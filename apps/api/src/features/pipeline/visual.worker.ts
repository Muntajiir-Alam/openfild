import { Job as BullJob, Worker } from 'bullmq';
import { QUEUE_NAMES } from '@studio/shared-types';
import { env } from '../../config/env';
import { createRedisClient } from '../../config/redis';
import { getStorageService } from '../../config/storage';
import {
  emitJobFailed,
  emitJobProgress,
  emitSceneTakeReady,
  emitSceneUpdated,
} from '../../shared/realtime/emitter';
import { sanitizeJobErrorMessage } from '../../shared/utils/errorSanitizer';
import { JobModel } from '../jobs/job.model';
import { ProjectModel } from '../projects/project.model';
import { SceneModel } from '../scenes/scene.model';
import { CharacterModel } from '../vault/character.model';
import { VisualGenJobData } from './queues';
import { enqueueOrchestratorEvent } from './orchestrator.service';
import { getVisualService } from './visual.service';
import { maybeTransitionProjectToReview } from './workers/shared';

async function emitVisualJobProgress(params: {
  bullJob: BullJob<VisualGenJobData>;
  jobId: string;
  projectId: string;
  sceneId: string;
  progress: number;
  status: 'ACTIVE' | 'COMPLETED';
  message: string;
  mediaUrl?: string | null;
}): Promise<void> {
  const { bullJob, jobId, projectId, sceneId, progress, status, message, mediaUrl } =
    params;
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
    sceneId,
    jobType: 'SCENE_GEN',
    status,
    progress,
    message,
    mediaUrl: mediaUrl ?? null,
    timestamp: new Date().toISOString(),
  });
}

function deriveProjectSceneSeed(projectId: string, orderIndex: number): number {
  let hash = 2166136261;
  for (let i = 0; i < projectId.length; i++) {
    hash ^= projectId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const base = Math.abs(hash) % 900_000_000;
  return base + orderIndex * 137;
}

export function createVisualWorker(): Worker<VisualGenJobData> {
  return new Worker<VisualGenJobData>(
    QUEUE_NAMES.VISUAL,
    async (bullJob) => {
      const {
        jobId,
        projectId,
        sceneId,
        customSeed,
        promptOverride,
        aspectRatioOverride,
        isTakeGeneration,
      } = bullJob.data;
      const queueJobId = bullJob.id ?? null;

      await JobModel.findByIdAndUpdate(jobId, {
        status: 'ACTIVE',
        queueJobId,
        $inc: { attempts: 1 },
        errorLog: null,
      });

      try {
        // 1. Fetch Scene & Project (aspectRatio) -> emit 15%
        const [scene, project] = await Promise.all([
          SceneModel.findById(sceneId),
          ProjectModel.findById(projectId),
        ]);

        if (!scene) {
          throw new Error(`Scene '${sceneId}' not found`);
        }
        if (!project) {
          throw new Error(`Project '${projectId}' not found`);
        }

        await emitVisualJobProgress({
          bullJob,
          jobId,
          projectId,
          sceneId,
          progress: 15,
          status: 'ACTIVE',
          message: `Generating visual for Scene #${scene.orderIndex} (${project.aspectRatio})`,
        });

        // 2. Determine Vault Character defaultSeed / deterministic project seed & generate image -> emit 65%
        let resolvedCharSeed: number | undefined;
        if (
          customSeed === undefined &&
          Array.isArray(project.characterIds) &&
          project.characterIds.length > 0
        ) {
          const lockedChars = await CharacterModel.find({
            _id: { $in: project.characterIds },
          });
          const lowerPrompt = scene.visualPrompt.toLowerCase();
          const matched = lockedChars.find((c) =>
            lowerPrompt.includes(c.name.toLowerCase()),
          );
          if (matched) {
            resolvedCharSeed = matched.defaultSeed;
          }
        }

        const seed =
          customSeed ??
          resolvedCharSeed ??
          deriveProjectSceneSeed(projectId, scene.orderIndex);
        const promptToUse = promptOverride?.trim() || scene.visualPrompt;
        const targetAspectRatio = aspectRatioOverride ?? project.aspectRatio;
        const imageResult = await getVisualService().generateSceneImage({
          prompt: promptToUse,
          aspectRatio: targetAspectRatio,
          seed,
          stylePreset: project.stylePreset,
        });

        await emitVisualJobProgress({
          bullJob,
          jobId,
          projectId,
          sceneId,
          progress: 65,
          status: 'ACTIVE',
          message: `Generated ${Math.round(imageResult.buffer.length / 1024)}KB image via ${imageResult.provider} (seed ${seed})`,
        });

        // 3. Save with timestamped filename to bust browser cache on regeneration
        const ext = imageResult.mimeType.includes('png') ? 'png' : 'jpg';
        const storageKey = `projects/${projectId}/visuals/scene_${scene.orderIndex}_${Date.now()}_${seed % 10000}.${ext}`;
        const mediaUrl = await getStorageService().saveFile(
          imageResult.buffer,
          storageKey,
        );

        const now = new Date();
        const takeId = `take_${now.getTime()}_${seed % 100000}`;
        const newTake = {
          id: takeId,
          url: mediaUrl,
          mediaType: 'image' as const,
          prompt: promptToUse,
          seed,
          createdAt: now,
        };

        const shouldSetActive = !isTakeGeneration || !scene.mediaUrl;
        const updateSet: Record<string, unknown> = shouldSetActive
          ? {
              mediaUrl,
              mediaProvider: imageResult.provider,
              mediaType: 'image',
              seed,
              status: 'MEDIA_READY',
            }
          : {};

        // 4. Atomically save take + optionally set active Scene media in MongoDB
        const updatedScene = await SceneModel.findByIdAndUpdate(
          sceneId,
          {
            ...(Object.keys(updateSet).length > 0 ? { $set: updateSet } : {}),
            $push: { takes: { $each: [newTake], $position: 0 } },
          },
          { new: true },
        );

        emitSceneTakeReady({
          projectId,
          sceneId,
          take: {
            ...newTake,
            createdAt: now.toISOString(),
          },
          timestamp: now.toISOString(),
        });

        if (updatedScene) {
          emitSceneUpdated({
            projectId,
            sceneId,
            status: updatedScene.status,
          });
        }

        if (!isTakeGeneration) {
          await maybeTransitionProjectToReview(projectId);
        }

        // 5. Mark Job COMPLETED and emit 100% with sceneId & mediaUrl
        await emitVisualJobProgress({
          bullJob,
          jobId,
          projectId,
          sceneId,
          progress: 100,
          status: 'COMPLETED',
          message: isTakeGeneration
            ? `Take ready for Scene #${scene.orderIndex} (seed ${seed})`
            : `Visual ready for Scene #${scene.orderIndex}`,
          mediaUrl,
        });

        if (!isTakeGeneration) {
          await enqueueOrchestratorEvent({
            projectId,
            event: 'ASSET_COMPLETED',
            stage: 'VISUAL',
            sceneId,
          });
        }
      } catch (error) {
        console.error(`[VisualWorker] Job ${jobId} failed:`, error);
        const errorLog = sanitizeJobErrorMessage(
          error,
          'Visual generation failed. Please retry.',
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
          sceneId,
          jobType: 'SCENE_GEN',
          errorLog,
          timestamp,
        });

        emitJobProgress({
          jobId,
          queueJobId,
          projectId,
          sceneId,
          jobType: 'SCENE_GEN',
          status: 'FAILED',
          progress: 0,
          message: 'Visual generation failed',
          errorLog,
          timestamp,
        });

        throw error;
      }
    },
    {
      connection: createRedisClient('worker:visual'),
      concurrency: env.WORKER_CONCURRENCY_VISUAL,
      limiter: {
        max: 2,
        duration: 5000,
      },
    },
  );
}
