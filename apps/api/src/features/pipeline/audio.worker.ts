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
import { sanitizeJobErrorMessage } from '../../shared/utils/errorSanitizer';
import { JobModel } from '../jobs/job.model';
import { ProjectModel } from '../projects/project.model';
import { SceneModel } from '../scenes/scene.model';
import { AudioTtsJobData } from './queues';
import { polishVoiceoverAudio } from './audioPolish.service';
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

        const effectiveVoiceId = scene.voiceIdOverride?.trim() || project.voiceId;

        await emitAudioJobProgress({
          bullJob,
          jobId,
          projectId,
          sceneId,
          progress: 15,
          status: 'ACTIVE',
          message: `Synthesizing audio for Scene #${scene.orderIndex} (${effectiveVoiceId})`,
        });

        // 2. Call TTS cascade -> apply FFmpeg Smart Silence Trim & Studio Voice EQ -> emit 65%
        const ttsResult = await getTTSService().synthesizeSpeech({
          text: scene.narrationText,
          voiceId: effectiveVoiceId,
          rate: project.voiceSpeed || '+5%',
        });

        const polished = await polishVoiceoverAudio({
          inputFilePath: ttsResult.tempFilePath,
          rawDurationMs: ttsResult.durationMs,
          wordTimestamps: ttsResult.wordTimestamps,
          autoTrimSilence: project.audioConfig?.autoTrimSilence ?? true,
          studioVoiceEq: project.audioConfig?.studioVoiceEq ?? true,
        });

        try {
          await emitAudioJobProgress({
            bullJob,
            jobId,
            projectId,
            sceneId,
            progress: 65,
            status: 'ACTIVE',
            message: `Polished ${polished.durationMs}ms voiceover via ${ttsResult.provider} (${polished.leadingTrimmedMs}ms dead pause trimmed)`,
          });

          // 3. Save polished MP3 via StorageService and atomically update Scene in MongoDB
          const storageKey = `projects/${projectId}/audio/scene_${scene.orderIndex}.mp3`;
          const basePublicUrl = await getStorageService().saveFile(
            polished.filePath,
            storageKey,
          );
          const audioUrl = `${basePublicUrl}?v=${Date.now()}`;

          const updatedScene = await SceneModel.findByIdAndUpdate(
            sceneId,
            {
              $set: {
                audioUrl,
                wordTimestamps: polished.wordTimestamps,
                durationMs: polished.durationMs,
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
          await Promise.all([ttsResult.cleanup(), polished.cleanup()]);
        }
      } catch (error) {
        console.error(`[AudioWorker] Job ${jobId} failed:`, error);
        const errorLog = sanitizeJobErrorMessage(
          error,
          'Voice synthesis failed. Please retry.',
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
