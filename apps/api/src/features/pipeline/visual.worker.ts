import { Job as BullJob, Worker } from 'bullmq';
import { QUEUE_NAMES } from '@studio/shared-types';
import { env } from '../../config/env';
import { createRedisClient } from '../../config/redis';
import { getStorageService } from '../../config/storage';
import {
  emitJobFailed,
  emitJobProgress,
  emitSceneUpdated,
} from '../../shared/realtime/emitter';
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
      const { jobId, projectId, sceneId, customSeed } = bullJob.data;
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
        const imageResult = await getVisualService().generateSceneImage({
          prompt: scene.visualPrompt,
          aspectRatio: project.aspectRatio,
          seed,
        });

        await emitVisualJobProgress({
          bullJob,
          jobId,
          projectId,
          sceneId,
          progress: 65,
          status: 'ACTIVE',
          message: `Validated ${Math.round(imageResult.buffer.length / 1024)}KB image (seed ${seed})`,
        });

        // 3. Save with timestamped filename to bust browser cache on regeneration
        const storageKey = `projects/${projectId}/visuals/scene_${scene.orderIndex}_${Date.now()}.jpg`;
        const mediaUrl = await getStorageService().saveFile(
          imageResult.buffer,
          storageKey,
        );

        // 4. Atomically update Scene in MongoDB
        const updatedScene = await SceneModel.findByIdAndUpdate(
          sceneId,
          {
            $set: {
              mediaUrl,
              mediaProvider: env.VISUAL_PROVIDER,
              mediaType: 'image',
              seed,
              status: 'MEDIA_READY',
            },
          },
          { new: true },
        );

        if (updatedScene) {
          emitSceneUpdated({
            projectId,
            sceneId,
            status: updatedScene.status,
          });
        }

        await maybeTransitionProjectToReview(projectId);

        // 5. Mark Job COMPLETED and emit 100% with sceneId & mediaUrl
        await emitVisualJobProgress({
          bullJob,
          jobId,
          projectId,
          sceneId,
          progress: 100,
          status: 'COMPLETED',
          message: `Visual ready for Scene #${scene.orderIndex}`,
          mediaUrl,
        });

        await enqueueOrchestratorEvent({
          projectId,
          event: 'ASSET_COMPLETED',
          stage: 'VISUAL',
          sceneId,
        });
      } catch (error) {
        const errorLog = error instanceof Error ? error.message : String(error);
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
