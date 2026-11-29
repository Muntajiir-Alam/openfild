import { Worker } from 'bullmq';
import { QUEUE_NAMES } from '@studio/shared-types';
import { createAnalyticsWorker } from '../analytics/analytics.worker';
import { createBatchCoordinatorWorker } from '../batches/batch.worker';
import { createPublishWorker } from '../publish/publish.worker';
import { SceneModel } from '../scenes/scene.model';
import { createAudioWorker } from './audio.worker';
import {
  createOrchestratorWorker,
  enqueueOrchestratorEvent,
} from './orchestrator.service';
import { createRenderWorker } from './render.worker';
import { createScriptWorker } from './script.worker';
import { createThumbnailWorker } from './thumbnail.worker';
import { createVisualWorker } from './visual.worker';

export function startPipelineWorkers(): Worker[] {
  const workers: Worker[] = [
    createScriptWorker(),
    createAudioWorker(),
    createVisualWorker(),
    createRenderWorker(),
    createThumbnailWorker(),
    createPublishWorker(),
    createOrchestratorWorker(),
    createBatchCoordinatorWorker(),
    createAnalyticsWorker(),
  ];

  for (const worker of workers) {
    worker.on('ready', () => {
      console.log(`[Worker:${worker.name}] Ready and listening`);
    });

    worker.on('failed', (job, error) => {
      console.error(`[Worker:${worker.name}] Job ${job?.id ?? 'unknown'} failed:`, error.message);

      if (!job || worker.name === QUEUE_NAMES.ORCHESTRATOR) {
        return;
      }

      const maxAttempts = job.opts?.attempts ?? 1;
      const exhausted = (job.attemptsMade ?? 0) >= maxAttempts;
      if (!exhausted) return;

      const data = job.data as { projectId?: string; sceneId?: string } | undefined;
      if (!data?.projectId) return;

      if (
        data.sceneId &&
        (worker.name === QUEUE_NAMES.AUDIO || worker.name === QUEUE_NAMES.VISUAL)
      ) {
        void SceneModel.findByIdAndUpdate(data.sceneId, { $set: { status: 'FAILED' } });
      }

      void enqueueOrchestratorEvent({
        projectId: data.projectId,
        event: 'STAGE_FAILED',
        stage: worker.name,
        sceneId: data.sceneId ?? null,
        errorMessage: error.message,
      });
    });

    worker.on('error', (error) => {
      console.error(`[Worker:${worker.name}] Error:`, error.message);
    });
  }

  return workers;
}
