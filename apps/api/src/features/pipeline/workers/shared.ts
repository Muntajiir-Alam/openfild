import { Job as BullJob } from 'bullmq';
import { JobType } from '@studio/shared-types';
import { Types } from 'mongoose';
import { env } from '../../../config/env';
import { emitJobProgress, emitProjectUpdated } from '../../../shared/realtime/emitter';
import { JobModel } from '../../jobs/job.model';
import { ProjectModel } from '../../projects/project.model';
import { SceneModel } from '../../scenes/scene.model';

export interface ProgressStep {
  progress: number;
  message: string;
}

export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function runWithProgressSimulation(params: {
  bullJob: BullJob;
  jobId: string;
  projectId: string;
  sceneId: string | null;
  jobType: JobType;
  steps: ProgressStep[];
  onComplete: () => Promise<void>;
}): Promise<void> {
  const { bullJob, jobId, projectId, sceneId, jobType, steps, onComplete } = params;
  const queueJobId = bullJob.id ?? null;

  await JobModel.findByIdAndUpdate(jobId, {
    status: 'ACTIVE',
    queueJobId,
    $inc: { attempts: 1 },
    errorLog: null,
  });

  try {
    for (const step of steps) {
      await delay(env.SIMULATION_STEP_DELAY_MS);
      await bullJob.updateProgress(step.progress);

      await JobModel.findByIdAndUpdate(jobId, {
        status: 'ACTIVE',
        progress: step.progress,
      });

      emitJobProgress({
        jobId,
        queueJobId,
        projectId,
        sceneId,
        jobType,
        status: 'ACTIVE',
        progress: step.progress,
        message: step.message,
        timestamp: new Date().toISOString(),
      });
    }

    await onComplete();

    await bullJob.updateProgress(100);
    await JobModel.findByIdAndUpdate(jobId, {
      status: 'COMPLETED',
      progress: 100,
    });

    emitJobProgress({
      jobId,
      queueJobId,
      projectId,
      sceneId,
      jobType,
      status: 'COMPLETED',
      progress: 100,
      message: `${jobType} completed`,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);

    await JobModel.findByIdAndUpdate(jobId, {
      status: 'FAILED',
      errorLog: errorMessage,
    });

    emitJobProgress({
      jobId,
      queueJobId,
      projectId,
      sceneId,
      jobType,
      status: 'FAILED',
      progress: 0,
      message: `${jobType} failed`,
      errorLog: errorMessage,
      timestamp: new Date().toISOString(),
    });

    throw error;
  }
}

export async function maybeTransitionProjectToReview(projectId: string): Promise<void> {
  const objectId = new Types.ObjectId(projectId);
  const scenes = await SceneModel.find({ projectId: objectId }).select('status');

  if (scenes.length === 0) return;

  const allReady = scenes.every((scene) => scene.status === 'MEDIA_READY');
  if (!allReady) return;

  const updatedProject = await ProjectModel.findOneAndUpdate(
    { _id: objectId, status: 'GENERATING' },
    { $set: { status: 'REVIEW' } },
    { new: true },
  );

  if (updatedProject) {
    emitProjectUpdated({
      projectId,
      status: 'REVIEW',
      finalVideoUrl: updatedProject.finalVideoUrl,
    });
  }
}
