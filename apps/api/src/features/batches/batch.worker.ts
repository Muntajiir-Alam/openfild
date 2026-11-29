import { Job as BullJob, Worker } from 'bullmq';
import { QUEUE_NAMES } from '@studio/shared-types';
import { createRedisClient, getSharedRedisClient } from '../../config/redis';
import { startAutoPilot } from '../pipeline/orchestrator.service';
import { BatchCoordinatorJobData, getBatchCoordinatorQueue } from '../pipeline/queues';
import { ProjectModel } from '../projects/project.model';
import { BatchModel } from './batch.model';

export function createBatchCoordinatorWorker(): Worker<BatchCoordinatorJobData> {
  return new Worker<BatchCoordinatorJobData>(
    QUEUE_NAMES.BATCH_COORDINATOR,
    async (bullJob: BullJob<BatchCoordinatorJobData>) => {
      const { batchId } = bullJob.data;
      const redis = getSharedRedisClient();
      const lockKey = `lock:batch-coordinator:${batchId}`;
      const acquired = await redis.set(lockKey, '1', 'EX', 15, 'NX');
      if (acquired !== 'OK') {
        return;
      }

      try {
        const batch = await BatchModel.findById(batchId);
        if (!batch || batch.status === 'PAUSED' || batch.status === 'COMPLETED') {
          return;
        }

        const projects = await ProjectModel.find({
          _id: { $in: batch.projectIds },
        });
        const projectMap = new Map(projects.map((p) => [p._id.toString(), p]));
        const orderedProjects = batch.projectIds
          .map((id) => projectMap.get(id.toString()))
          .filter((p): p is NonNullable<typeof p> => Boolean(p));

        // Resource Protection: Ensure strictly 1 project in the batch runs at a time
        const currentlyRunning = orderedProjects.find(
          (p) => p.autoPilot?.state === 'RUNNING',
        );
        if (currentlyRunning) {
          batch.status = 'PROCESSING';
          batch.currentProjectId = currentlyRunning._id as typeof batch.currentProjectId;
          await batch.save();
          return;
        }

        // Also respect global Docker single-project auto-pilot safety:
        // If another batch or manual auto-pilot project is actively running, re-check shortly.
        const anyActiveBatchProject = await ProjectModel.findOne({
          batchId: { $ne: null },
          'autoPilot.state': 'RUNNING',
        });
        if (anyActiveBatchProject) {
          await getBatchCoordinatorQueue().add(
            'batch-wait-active',
            { batchId, action: 'PROCESS_NEXT' },
            { delay: 5000 },
          );
          return;
        }

        const nextProject = orderedProjects.find(
          (p) => (p.autoPilot?.state ?? 'IDLE') === 'IDLE',
        );

        if (!nextProject) {
          batch.status = 'COMPLETED';
          batch.currentProjectId = null;
          await batch.save();
          return;
        }

        batch.status = 'PROCESSING';
        batch.currentProjectId = nextProject._id as typeof batch.currentProjectId;
        await batch.save();

        try {
          await startAutoPilot(nextProject._id.toString(), {
            macroId: batch.macroId ?? 'VIRAL_SHORTS',
            stopBeforePublish: batch.scheduleConfig.stopBeforePublish ?? true,
            targetPlatforms: batch.scheduleConfig.targetPlatforms ?? [],
            scheduledAt: nextProject.autoPilot?.scheduledAt
              ? nextProject.autoPilot.scheduledAt.toISOString()
              : null,
          });
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          await ProjectModel.findByIdAndUpdate(nextProject._id, {
            $set: {
              'autoPilot.state': 'FAILED',
              'autoPilot.failedStage': 'BATCH_START',
              'autoPilot.errorMessage': message,
            },
          });
          await getBatchCoordinatorQueue().add('batch-recover-next', {
            batchId,
            action: 'PROCESS_NEXT',
          });
        }
      } finally {
        await redis.del(lockKey).catch(() => undefined);
      }
    },
    {
      connection: createRedisClient('worker:batch-coordinator'),
      concurrency: 1,
    },
  );
}
