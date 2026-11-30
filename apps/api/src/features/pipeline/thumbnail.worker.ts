import { renderStill, selectComposition } from '@remotion/renderer';
import { Worker } from 'bullmq';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { QUEUE_NAMES } from '@studio/shared-types';
import {
  THUMBNAIL_16X9_ID,
  THUMBNAIL_9X16_ID,
  ThumbnailCompositionProps,
} from '@studio/video-engine';
import { Types } from 'mongoose';
import { env } from '../../config/env';
import { createRedisClient } from '../../config/redis';
import { getStorageService } from '../../config/storage';
import {
  emitJobFailed,
  emitJobProgress,
  emitProjectThumbnailReady,
  emitProjectUpdated,
} from '../../shared/realtime/emitter';
import { sanitizeJobErrorMessage } from '../../shared/utils/errorSanitizer';
import { JobModel } from '../jobs/job.model';
import { ProjectModel } from '../projects/project.model';
import { SceneModel } from '../scenes/scene.model';
import { BrandKitModel } from '../vault/brandKit.model';
import { ThumbnailGenJobData } from './queues';
import { getRemotionBundleLocation, resolveAssetUrlForRemotion } from './remotion-bundle';

export function deriveThumbnailHeadline(
  requested?: string | null,
  existing?: string | null,
  suggestedTitle?: string | null,
  projectTitle?: string,
): string {
  const candidate =
    requested?.trim() ||
    existing?.trim() ||
    suggestedTitle?.trim() ||
    projectTitle?.trim() ||
    'THE UNTOLD STORY';

  const cleanWords = candidate
    .replace(/[#@*_~`]/g, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 5);

  return (cleanWords.length > 0 ? cleanWords.join(' ') : 'WATCH THIS NOW').toUpperCase();
}

export async function renderProjectThumbnail(params: {
  projectId: string;
  sceneId?: string;
  headlineText?: string;
  badgeText?: string;
}): Promise<{
  thumbnailUrl: string;
  thumbnailHeadline: string;
  thumbnailBadgeText: string | null;
}> {
  const { projectId, sceneId, headlineText, badgeText } = params;

  const [project, scenes] = await Promise.all([
    ProjectModel.findById(projectId),
    SceneModel.find({ projectId: new Types.ObjectId(projectId) }).sort({ orderIndex: 1 }),
  ]);

  if (!project) {
    throw new Error(`Project '${projectId}' not found`);
  }

  const chosenScene =
    (sceneId
      ? scenes.find((s) => s._id.toString() === sceneId && Boolean(s.mediaUrl))
      : undefined) ??
    scenes.find((s) => Boolean(s.mediaUrl));

  if (!chosenScene || !chosenScene.mediaUrl) {
    throw new Error('Cannot generate thumbnail before at least one scene visual is ready');
  }

  const brandKit = project.brandKitId
    ? await BrandKitModel.findById(project.brandKitId)
    : null;

  const finalHeadline = deriveThumbnailHeadline(
    headlineText,
    project.thumbnailHeadline,
    project.suggestedMetadata?.title,
    project.title,
  );
  const finalBadge =
    badgeText !== undefined
      ? badgeText.trim() || null
      : project.thumbnailBadgeText ?? (project.aspectRatio === '9:16' ? 'SHORTS' : 'NEW');

  const accentColor = brandKit?.captionTheme?.highlightColor || '#22C55E';
  const logoUrl = brandKit?.logoUrl
    ? resolveAssetUrlForRemotion(brandKit.logoUrl)
    : undefined;

  const compositionId =
    project.aspectRatio === '16:9' ? THUMBNAIL_16X9_ID : THUMBNAIL_9X16_ID;

  const inputProps: ThumbnailCompositionProps = {
    backgroundImageUrl: resolveAssetUrlForRemotion(chosenScene.mediaUrl),
    headlineText: finalHeadline,
    badgeText: finalBadge ?? undefined,
    accentColor,
    logoUrl,
    aspectRatio: project.aspectRatio,
  };

  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'thumb-'));
  const tempOutputPath = path.join(tempDir, 'thumbnail.png');

  try {
    const serveUrl = await getRemotionBundleLocation();
    const composition = await selectComposition({
      serveUrl,
      id: compositionId,
      inputProps,
    });

    await renderStill({
      composition,
      serveUrl,
      output: tempOutputPath,
      imageFormat: 'png',
      inputProps,
    });

    const storageKey = `projects/${projectId}/final/thumb_${Date.now()}.png`;
    const thumbnailUrl = await getStorageService().saveFile(tempOutputPath, storageKey);

    project.thumbnailUrl = thumbnailUrl;
    project.thumbnailHeadline = finalHeadline;
    project.thumbnailBadgeText = finalBadge;
    await project.save();

    const timestamp = new Date().toISOString();
    emitProjectThumbnailReady({
      projectId,
      thumbnailUrl,
      thumbnailHeadline: finalHeadline,
      thumbnailBadgeText: finalBadge,
      timestamp,
    });

    emitProjectUpdated({
      projectId,
      status: project.status,
      finalVideoUrl: project.finalVideoUrl,
      thumbnailUrl,
    });

    return {
      thumbnailUrl,
      thumbnailHeadline: finalHeadline,
      thumbnailBadgeText: finalBadge,
    };
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true });
  }
}

export function createThumbnailWorker(): Worker<ThumbnailGenJobData> {
  return new Worker<ThumbnailGenJobData>(
    QUEUE_NAMES.THUMBNAIL,
    async (bullJob) => {
      const { jobId, projectId, sceneId, headlineText, badgeText } = bullJob.data;
      const queueJobId = bullJob.id ?? null;

      await JobModel.findByIdAndUpdate(jobId, {
        status: 'ACTIVE',
        queueJobId,
        $inc: { attempts: 1 },
        errorLog: null,
      });

      emitJobProgress({
        jobId,
        queueJobId,
        projectId,
        sceneId: sceneId ?? null,
        jobType: 'THUMBNAIL',
        status: 'ACTIVE',
        progress: 25,
        message: 'Rendering high-CTR still thumbnail via Remotion...',
        timestamp: new Date().toISOString(),
      });

      try {
        const result = await renderProjectThumbnail({
          projectId,
          sceneId,
          headlineText,
          badgeText,
        });

        await Promise.all([
          bullJob.updateProgress(100),
          JobModel.findByIdAndUpdate(jobId, {
            status: 'COMPLETED',
            progress: 100,
            queueJobId,
          }),
        ]);

        emitJobProgress({
          jobId,
          queueJobId,
          projectId,
          sceneId: sceneId ?? null,
          jobType: 'THUMBNAIL',
          status: 'COMPLETED',
          progress: 100,
          message: `Thumbnail ready: ${result.thumbnailHeadline}`,
          timestamp: new Date().toISOString(),
        });
      } catch (error) {
        console.error(`[ThumbnailWorker] Job ${jobId} failed:`, error);
        const errorLog = sanitizeJobErrorMessage(
          error,
          'Thumbnail generation failed. Please retry.',
        );
        const timestamp = new Date().toISOString();

        await JobModel.findByIdAndUpdate(jobId, {
          status: 'FAILED',
          errorLog,
        });

        emitJobFailed({
          jobId,
          queueJobId,
          projectId,
          sceneId: sceneId ?? null,
          jobType: 'THUMBNAIL',
          errorLog,
          timestamp,
        });

        emitJobProgress({
          jobId,
          queueJobId,
          projectId,
          sceneId: sceneId ?? null,
          jobType: 'THUMBNAIL',
          status: 'FAILED',
          progress: 0,
          message: 'Thumbnail generation failed',
          errorLog,
          timestamp,
        });

        throw error;
      }
    },
    {
      connection: createRedisClient('worker:thumbnail'),
      concurrency: env.WORKER_CONCURRENCY_RENDER,
    },
  );
}
