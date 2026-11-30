import { renderMedia, selectComposition } from '@remotion/renderer';
import { Job as BullJob, Worker } from 'bullmq';
import { execFile } from 'child_process';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { promisify } from 'util';
import {
  QUEUE_NAMES,
  TimelineState,
  VideoBrandKitInput,
  WordTimestamp,
} from '@studio/shared-types';
import {
  DEFAULT_CAPTION_STYLE,
  VIDEO_COMPOSITION_ID,
  VIDEO_FPS,
  VideoCompositionProps,
  VideoSceneInput,
  timelineStateToCompositionProps,
} from '@studio/video-engine';
import { Types } from 'mongoose';
import { env } from '../../config/env';
import { createRedisClient } from '../../config/redis';
import { getStorageService } from '../../config/storage';
import {
  emitJobFailed,
  emitJobProgress,
  emitProjectUpdated,
} from '../../shared/realtime/emitter';
import { sanitizeJobErrorMessage } from '../../shared/utils/errorSanitizer';
import { JobModel } from '../jobs/job.model';
import { ProjectModel } from '../projects/project.model';
import { triggerProjectThumbnailGeneration } from '../projects/project.service';
import { SceneModel } from '../scenes/scene.model';
import { BrandKitModel } from '../vault/brandKit.model';
import { FfmpegSceneInput, renderWithFFmpeg } from './ffmpeg-render.service';
import { enqueueOrchestratorEvent } from './orchestrator.service';
import { RenderVideoJobData } from './queues';
import { getRemotionBundleLocation, resolveAssetUrlForRemotion } from './remotion-bundle';

const execFileAsync = promisify(execFile);

/** Check if Chromium / Google Chrome is available on this machine */
async function chromiumAvailable(): Promise<string | null> {
  for (const bin of ['chromium', 'chromium-browser', 'google-chrome', 'google-chrome-stable']) {
    try {
      const { stdout } = await execFileAsync('which', [bin]);
      const p = stdout.trim();
      if (p) return p;
    } catch {
      // not found
    }
  }
  return null;
}

async function emitRenderProgress(params: {
  bullJob: BullJob<RenderVideoJobData>;
  jobId: string;
  projectId: string;
  progress: number;
  status: 'ACTIVE' | 'COMPLETED';
  message: string;
  finalVideoUrl?: string | null;
}): Promise<void> {
  const { bullJob, jobId, projectId, progress, status, message, finalVideoUrl } = params;
  const queueJobId = bullJob.id ?? null;

  await Promise.all([
    bullJob.updateProgress(progress),
    JobModel.findByIdAndUpdate(jobId, {
      status,
      progress,
      queueJobId,
    }),
  ]);

  emitJobProgress({
    jobId,
    queueJobId,
    projectId,
    sceneId: null,
    jobType: 'RENDER',
    status,
    progress,
    message,
    finalVideoUrl: finalVideoUrl ?? null,
    timestamp: new Date().toISOString(),
  });
}

export function createRenderWorker(): Worker<RenderVideoJobData> {
  return new Worker<RenderVideoJobData>(
    QUEUE_NAMES.RENDER,
    async (bullJob) => {
      const { jobId, projectId } = bullJob.data;
      const queueJobId = bullJob.id ?? null;

      await JobModel.findByIdAndUpdate(jobId, {
        status: 'ACTIVE',
        queueJobId,
        $inc: { attempts: 1 },
        errorLog: null,
      });

      const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'render-'));
      const tempOutputPath = path.join(tempDir, 'output.mp4');

      try {
        const [project, scenes] = await Promise.all([
          ProjectModel.findById(projectId),
          SceneModel.find({ projectId: new Types.ObjectId(projectId) }).sort({
            orderIndex: 1,
          }),
        ]);

        if (!project) {
          throw new Error(`Project '${projectId}' not found`);
        }
        if (scenes.length === 0) {
          throw new Error('Cannot render a project with zero scenes');
        }

        const missingAudio = scenes
          .filter((s) => !s.audioUrl)
          .map((s) => `#${s.orderIndex}`);
        const missingVisuals = scenes
          .filter((s) => !s.mediaUrl)
          .map((s) => `#${s.orderIndex}`);

        if (missingAudio.length > 0 || missingVisuals.length > 0) {
          const parts: string[] = [];
          if (missingAudio.length > 0) {
            parts.push(`missing audio for scene(s) ${missingAudio.join(', ')}`);
          }
          if (missingVisuals.length > 0) {
            parts.push(`missing visual for scene(s) ${missingVisuals.join(', ')}`);
          }
          throw new Error(`Project is not ready to render: ${parts.join('; ')}`);
        }

        project.status = 'RENDERING';
        await project.save();

        emitProjectUpdated({
          projectId,
          status: 'RENDERING',
          finalVideoUrl: project.finalVideoUrl,
        });

        const chromiumPath = await chromiumAvailable();
        const useRemotionEngine = !!chromiumPath;

        await emitRenderProgress({
          bullJob,
          jobId,
          projectId,
          progress: 5,
          status: 'ACTIVE',
          message: useRemotionEngine
            ? `Preparing Remotion bundle for ${scenes.length} scenes`
            : `Chromium not found — using FFmpeg Pro engine (captions + Ken Burns + BGM) for ${scenes.length} scenes`,
        });

        const brandKitDoc = project.brandKitId
          ? await BrandKitModel.findById(project.brandKitId)
          : null;
        const brandKitInput: VideoBrandKitInput | undefined = brandKitDoc
          ? {
              logoUrl: brandKitDoc.logoUrl
                ? resolveAssetUrlForRemotion(brandKitDoc.logoUrl)
                : null,
              logoPosition: brandKitDoc.logoPosition,
              logoOpacity: brandKitDoc.logoOpacity,
              captionTheme: brandKitDoc.captionTheme,
            }
          : undefined;

        const savedTimeline: TimelineState | null = project.timeline ?? null;

        const sceneById = new Map(scenes.map((s) => [s._id.toString(), s]));
        const orderedScenes = savedTimeline?.visualTrack?.length
          ? savedTimeline.visualTrack
              .map((v) => sceneById.get(v.sceneId))
              .filter((s): s is NonNullable<typeof s> => Boolean(s))
          : scenes;
        const effectiveScenes = orderedScenes.length > 0 ? orderedScenes : scenes;

        const buildSyncedProps = (): VideoCompositionProps => {
          if (savedTimeline && savedTimeline.visualTrack.length > 0) {
            const hydrated: TimelineState = {
              ...savedTimeline,
              visualTrack: savedTimeline.visualTrack.map((v) => {
                const dbScene = sceneById.get(v.sceneId);
                return {
                  ...v,
                  mediaUrl: dbScene?.mediaUrl ?? v.mediaUrl,
                  mediaType: dbScene?.mediaType ?? v.mediaType ?? 'image',
                };
              }),
              audioTrack: savedTimeline.audioTrack.map((a) => {
                const dbScene = sceneById.get(a.sceneId);
                return {
                  ...a,
                  audioUrl: dbScene?.audioUrl ?? a.audioUrl,
                };
              }),
              captionTrack: {
                ...savedTimeline.captionTrack,
                segments: savedTimeline.captionTrack.segments.map((c) => {
                  const dbScene = sceneById.get(c.sceneId);
                  const freshTs = Array.isArray(dbScene?.wordTimestamps)
                    ? (dbScene.wordTimestamps as WordTimestamp[])
                    : c.wordTimestamps;
                  return {
                    ...c,
                    wordTimestamps: freshTs,
                  };
                }),
              },
            };
            return timelineStateToCompositionProps(
              hydrated,
              resolveAssetUrlForRemotion,
              brandKitInput,
            );
          }

          const videoScenes: VideoSceneInput[] = effectiveScenes.map((scene) => {
            const rawTimestamps = Array.isArray(scene.wordTimestamps)
              ? (scene.wordTimestamps as WordTimestamp[])
              : [];

            return {
              id: scene._id.toString(),
              orderIndex: scene.orderIndex,
              mediaUrl: resolveAssetUrlForRemotion(scene.mediaUrl!),
              mediaType: scene.mediaType ?? 'image',
              audioUrl: resolveAssetUrlForRemotion(scene.audioUrl!),
              durationMs:
                scene.durationMs ??
                (scene.estimatedDurationSec ? scene.estimatedDurationSec * 1000 : 4000),
              cameraMotion: scene.cameraMotion ?? 'static',
              wordTimestamps: rawTimestamps,
            };
          });

          return {
            aspectRatio: project.aspectRatio,
            fps: VIDEO_FPS,
            bgmUrl: project.bgmUrl ? resolveAssetUrlForRemotion(project.bgmUrl) : undefined,
            bgmVolume: project.bgmVolume ?? 0.15,
            brandKit: brandKitInput,
            captionStyle: brandKitInput?.captionTheme
              ? {
                  ...DEFAULT_CAPTION_STYLE,
                  font: brandKitInput.captionTheme.fontFamily,
                  highlightColor: brandKitInput.captionTheme.highlightColor,
                }
              : undefined,
            scenes: videoScenes,
          };
        };

        const inputProps = buildSyncedProps();

        if (useRemotionEngine) {
          const serveUrl = await getRemotionBundleLocation();

          await emitRenderProgress({
            bullJob,
            jobId,
            projectId,
            progress: 10,
            status: 'ACTIVE',
            message: 'Selecting Remotion composition and starting H.264 encode',
          });

          const composition = await selectComposition({
            serveUrl,
            id: VIDEO_COMPOSITION_ID,
            inputProps,
          });

          let lastEmittedProgress = 10;

          await renderMedia({
            composition,
            serveUrl,
            codec: 'h264',
            pixelFormat: 'yuv420p',
            outputLocation: tempOutputPath,
            inputProps,
            onProgress: ({ progress }) => {
              const mapped = Math.min(95, Math.max(10, Math.round(10 + progress * 85)));
              if (mapped >= lastEmittedProgress + 5 || (mapped === 95 && lastEmittedProgress < 95)) {
                lastEmittedProgress = mapped;
                void emitRenderProgress({
                  bullJob,
                  jobId,
                  projectId,
                  progress: mapped,
                  status: 'ACTIVE',
                  message: `Rendering video frames... ${mapped}%`,
                });
              }
            },
          });
        } else {
          const ffmpegScenes: FfmpegSceneInput[] = inputProps.scenes.map((scene) => ({
            mediaUrl: scene.mediaUrl,
            mediaType: scene.mediaType ?? 'image',
            audioUrl: scene.audioUrl,
            durationMs: scene.durationMs,
            cameraMotion: scene.cameraMotion,
            wordTimestamps: scene.wordTimestamps,
          }));

          let lastEmittedPct = 10;
          await renderWithFFmpeg({
            scenes: ffmpegScenes,
            aspectRatio: inputProps.aspectRatio,
            fps: inputProps.fps || VIDEO_FPS,
            bgmUrl: inputProps.bgmUrl,
            bgmVolume: inputProps.bgmVolume ?? 0.15,
            captionStyle: inputProps.captionStyle,
            showCaptions: inputProps.showCaptions ?? true,
            outputPath: tempOutputPath,
            tempDir,
            onProgress: (pct) => {
              const mapped = Math.min(95, Math.round(10 + pct * 0.85));
              if (mapped >= lastEmittedPct + 5 || mapped === 95) {
                lastEmittedPct = mapped;
                void emitRenderProgress({
                  bullJob,
                  jobId,
                  projectId,
                  progress: mapped,
                  status: 'ACTIVE',
                  message: `FFmpeg Pro encoding (motion + captions)... ${mapped}%`,
                });
              }
            },
          });
        }

        const storageKey = `projects/${projectId}/final/video_${Date.now()}.mp4`;
        const finalVideoUrl = await getStorageService().saveFile(
          tempOutputPath,
          storageKey,
        );

        project.finalVideoUrl = finalVideoUrl;
        project.status = 'DONE';
        await project.save();

        if (!project.thumbnailUrl && !project.autoPilot?.enabled) {
          void triggerProjectThumbnailGeneration(projectId, {}).catch((err) => {
            console.warn(
              `[RenderWorker] Failed to auto-queue thumbnail for '${projectId}':`,
              err instanceof Error ? err.message : String(err),
            );
          });
        }

        emitProjectUpdated({
          projectId,
          status: 'DONE',
          finalVideoUrl,
        });

        await emitRenderProgress({
          bullJob,
          jobId,
          projectId,
          progress: 100,
          status: 'COMPLETED',
          message: useRemotionEngine
            ? 'Final 1080p MP4 render complete (Remotion)'
            : 'Final 1080p MP4 render complete (FFmpeg Pro)',
          finalVideoUrl,
        });

        await enqueueOrchestratorEvent({
          projectId,
          event: 'RENDER_COMPLETED',
          stage: 'RENDER',
        });
      } catch (error) {
        console.error(`[RenderWorker] Job ${jobId} failed:`, error);
        const errorLog = sanitizeJobErrorMessage(
          error,
          'Video render failed. Please retry.',
        );
        const timestamp = new Date().toISOString();

        await JobModel.findByIdAndUpdate(jobId, {
          status: 'FAILED',
          errorLog,
        });

        const reverted = await ProjectModel.findByIdAndUpdate(
          projectId,
          { $set: { status: 'REVIEW' } },
          { new: true },
        );

        if (reverted) {
          emitProjectUpdated({
            projectId,
            status: reverted.status,
            finalVideoUrl: reverted.finalVideoUrl,
          });
        }

        emitJobFailed({
          jobId,
          queueJobId,
          projectId,
          sceneId: null,
          jobType: 'RENDER',
          errorLog,
          timestamp,
        });

        emitJobProgress({
          jobId,
          queueJobId,
          projectId,
          sceneId: null,
          jobType: 'RENDER',
          status: 'FAILED',
          progress: 0,
          message: 'Video render failed',
          errorLog,
          timestamp,
        });

        throw error;
      } finally {
        await fs.rm(tempDir, { recursive: true, force: true });
      }
    },
    {
      connection: createRedisClient('worker:render'),
      concurrency: env.WORKER_CONCURRENCY_RENDER,
    },
  );
}
