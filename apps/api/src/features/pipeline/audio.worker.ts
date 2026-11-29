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
import { AudioTtsJobData } from './queues';
import { enqueueOrchestratorEvent } from './orchestrator.service';
import { getTTSService } from './tts.service';

async function emitAudioJobProgress(params: {
  bullJob: BullJob<AudioTtsJobData>;
  jobId: string;
  projectId: string;
  sceneId: string;
  progress: number;
  status: 'ACTIVE' | 'COMPLETED';
  message: string;
  audioUrl?: string | null;
}): Promise<void> {
  const { bullJob, jobId, projectId, sceneId, progress, status, message, audioUrl } =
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
    jobType: 'TTS',
    status,
    progress,
    message,
    audioUrl: audioUrl ?? null,
    timestamp: new Date().toISOString(),
  });
}

export function createAudioWorker(): Worker<AudioTtsJobData> {
  return new Worker<AudioTtsJobData>(
    QUEUE_NAMES.AUDIO,
    async (bullJob) => {
      const { jobId, projectId, sceneId } = bullJob.data;
      const queueJobId = bullJob.id ?? null;

      await JobModel.findByIdAndUpdate(jobId, {
        status: 'ACTIVE',
        queueJobId,
        $inc: { attempts: 1 },
        errorLog: null,
      });

      try {
        // 1. Fetch Scene and Project (voiceId & voiceSpeed) -> emit 15%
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

        await emitAudioJobProgress({
          bullJob,
          jobId,
          projectId,
          sceneId,
          progress: 15,
          status: 'ACTIVE',
          message: `Synthesizing audio for Scene #${scene.orderIndex} (${project.voiceId})`,
        });

        // 2. Call Edge-TTS service -> emit 65%
        const ttsResult = await getTTSService().synthesizeSpeech({
          text: scene.narrationText,
          voiceId: project.voiceId,
          rate: project.voiceSpeed || '+5%',
        });

        try {
          await emitAudioJobProgress({
            bullJob,
            jobId,
            projectId,
            sceneId,
            progress: 65,
            status: 'ACTIVE',
            message: `Generated ${ttsResult.durationMs}ms voiceover with ${ttsResult.wordTimestamps.length} word timestamps`,
          });

          // 3. Save MP3 via StorageService and atomically update Scene in MongoDB
          const storageKey = `projects/${projectId}/audio/scene_${scene.orderIndex}.mp3`;
          const basePublicUrl = await getStorageService().saveFile(
            ttsResult.tempFilePath,
            storageKey,
          );
          const audioUrl = `${basePublicUrl}?v=${Date.now()}`;

          const updatedScene = await SceneModel.findByIdAndUpdate(
            sceneId,
            {
              $set: {
                audioUrl,
                wordTimestamps: ttsResult.wordTimestamps,
                durationMs: ttsResult.durationMs,
                status: 'AUDIO_READY',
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

          // 4. Mark Job COMPLETED and emit 100% with sceneId & audioUrl
          await emitAudioJobProgress({
            bullJob,
            jobId,
            projectId,
            sceneId,
            progress: 100,
            status: 'COMPLETED',
            message: `Audio ready for Scene #${scene.orderIndex}`,
            audioUrl,
          });

          await enqueueOrchestratorEvent({
            projectId,
            event: 'ASSET_COMPLETED',
            stage: 'AUDIO',
            sceneId,
          });
        } finally {
          await ttsResult.cleanup();
        }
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
          jobType: 'TTS',
          errorLog,
          timestamp,
        });

        emitJobProgress({
          jobId,
          queueJobId,
          projectId,
          sceneId,
          jobType: 'TTS',
          status: 'FAILED',
          progress: 0,
          message: 'Audio synthesis failed',
          errorLog,
          timestamp,
        });

        throw error;
      }
    },
    {
      connection: createRedisClient('worker:audio'),
      concurrency: env.WORKER_CONCURRENCY_AUDIO,
    },
  );
}
