import { JobDTO, JobType } from '@studio/shared-types';
import { Types } from 'mongoose';
import { NotFoundError } from '../../shared/middleware/error-handler';
import { assertProjectOwnership } from '../auth/ownership';
import { JobModel, toJobDTO } from './job.model';

export interface CreateJobParams {
  projectId: string;
  sceneId?: string | null;
  jobType: JobType;
  queueJobId?: string | null;
}

export async function createJobRecord(params: CreateJobParams): Promise<JobDTO> {
  const doc = await JobModel.create({
    projectId: new Types.ObjectId(params.projectId),
    sceneId: params.sceneId ? new Types.ObjectId(params.sceneId) : null,
    jobType: params.jobType,
    queueJobId: params.queueJobId ?? null,
    status: 'QUEUED',
    progress: 0,
    attempts: 0,
  });
  return toJobDTO(doc);
}

export async function attachQueueJobId(jobId: string, queueJobId: string): Promise<void> {
  await JobModel.findByIdAndUpdate(jobId, { queueJobId });
}

export async function listJobsByProject(
  projectId: string,
  userId?: string,
): Promise<JobDTO[]> {
  await assertProjectOwnership(projectId, userId);
  const docs = await JobModel.find({ projectId: new Types.ObjectId(projectId) })
    .sort({ createdAt: -1 })
    .limit(100);
  return docs.map(toJobDTO);
}

export async function getJobById(jobId: string, userId?: string): Promise<JobDTO> {
  const doc = await JobModel.findById(jobId);
  if (!doc) {
    throw new NotFoundError('Job', jobId);
  }
  await assertProjectOwnership(doc.projectId, userId);
  return toJobDTO(doc);
}
