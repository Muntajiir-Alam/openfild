import { JobDTO, JobType } from '@studio/shared-types';
import { Types } from 'mongoose';
import { BadRequestError, NotFoundError } from '../../shared/middleware/error-handler';
import { assertProjectOwnership } from '../auth/ownership';
import {
  getAudioQueue,
  getRenderQueue,
  getScriptQueue,
  getThumbnailQueue,
  getVisualQueue,
} from '../pipeline/queues';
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

export async function retryJobById(jobId: string, userId?: string): Promise<JobDTO> {
  const doc = await JobModel.findById(jobId);
  if (!doc) {
    throw new NotFoundError('Job', jobId);
  }
  await assertProjectOwnership(doc.projectId, userId);

  const projectId = doc.projectId.toString();
  const sceneId = doc.sceneId?.toString() ?? null;

  doc.status = 'QUEUED';
  doc.progress = 0;
  doc.errorLog = null;
  await doc.save();

  if (doc.jobType === 'SCRIPT_PARSE') {
    const q = await getScriptQueue().add('parse-script', {
      jobId: doc._id.toString(),
      projectId,
    });
    if (q.id) await attachQueueJobId(doc._id.toString(), q.id);
  } else if (doc.jobType === 'TTS' && sceneId) {
    const q = await getAudioQueue().add('generate-tts', {
      jobId: doc._id.toString(),
      projectId,
      sceneId,
    });
    if (q.id) await attachQueueJobId(doc._id.toString(), q.id);
  } else if (doc.jobType === 'SCENE_GEN' && sceneId) {
    const q = await getVisualQueue().add('generate-visual', {
      jobId: doc._id.toString(),
      projectId,
      sceneId,
    });
    if (q.id) await attachQueueJobId(doc._id.toString(), q.id);
  } else if (doc.jobType === 'RENDER') {
    const q = await getRenderQueue().add('render-video', {
      jobId: doc._id.toString(),
      projectId,
    });
    if (q.id) await attachQueueJobId(doc._id.toString(), q.id);
  } else if (doc.jobType === 'THUMBNAIL' && sceneId) {
    const q = await getThumbnailQueue().add('render-thumbnail', {
      jobId: doc._id.toString(),
      projectId,
      sceneId,
    });
    if (q.id) await attachQueueJobId(doc._id.toString(), q.id);
  } else {
    throw new BadRequestError(`Job type ${doc.jobType} cannot be retried from this endpoint`);
  }

  return toJobDTO(doc);
}

export async function deleteJobById(
  jobId: string,
  userId?: string,
): Promise<{ id: string }> {
  const doc = await JobModel.findById(jobId);
  if (!doc) {
    throw new NotFoundError('Job', jobId);
  }
  await assertProjectOwnership(doc.projectId, userId);
  await JobModel.findByIdAndDelete(jobId);
  return { id: jobId };
}
