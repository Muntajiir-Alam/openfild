import { PublishLogDTO } from '@studio/shared-types';
import { Types } from 'mongoose';
import { BadRequestError, NotFoundError } from '../../shared/middleware/error-handler';
import { emitJobProgress, emitPublishStatus } from '../../shared/realtime/emitter';
import { getPublishQueue } from '../jobs/job.queues';
import { attachQueueJobId, createJobRecord } from '../jobs/job.service';
import { ProjectModel } from '../projects/project.model';
import { IPublishLog, PublishLogModel, toPublishLogDTO } from './publish-log.model';
import { CreatePublishLogBody, PublishProjectBody } from './publish.schema';
import { SocialAccountModel } from './socialAccount.model';

async function enqueuePublishLog(
  logDoc: IPublishLog,
  delayMs: number,
): Promise<void> {
  const projectId = logDoc.projectId.toString();
  const publishLogId = logDoc._id.toString();

  const job = await createJobRecord({
    projectId,
    sceneId: null,
    jobType: 'PUBLISH',
  });

  const qJob = await getPublishQueue().add(
    `publish-${logDoc.platform.toLowerCase()}`,
    {
      publishLogId,
      projectId,
      jobId: job.id,
    },
    {
      delay: delayMs,
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 10000,
      },
    },
  );

  if (qJob.id) {
    await attachQueueJobId(job.id, qJob.id);
    job.queueJobId = qJob.id;
  }

  emitPublishStatus({
    projectId,
    logId: publishLogId,
    platform: logDoc.platform,
    status: logDoc.status,
    timestamp: new Date().toISOString(),
  });

  emitJobProgress({
    jobId: job.id,
    queueJobId: job.queueJobId,
    projectId,
    sceneId: null,
    jobType: 'PUBLISH',
    status: 'QUEUED',
    progress: 0,
    message:
      delayMs > 0
        ? `Scheduled ${logDoc.platform} publish in ${Math.round(delayMs / 60000)}m`
        : `Queued immediate ${logDoc.platform} publish`,
    timestamp: new Date().toISOString(),
  });
}

export async function listPublishLogsByProject(projectId: string): Promise<PublishLogDTO[]> {
  const docs = await PublishLogModel.find({
    projectId: new Types.ObjectId(projectId),
  }).sort({ createdAt: -1 });
  return docs.map(toPublishLogDTO);
}

export async function createPublishLog(input: CreatePublishLogBody): Promise<PublishLogDTO> {
  const projectExists = await ProjectModel.exists({ _id: input.projectId });
  if (!projectExists) {
    throw new NotFoundError('Project', input.projectId);
  }

  const doc = await PublishLogModel.create({
    projectId: new Types.ObjectId(input.projectId),
    platform: input.platform,
    captionTitle: input.captionTitle,
    description: input.description,
    hashtags: input.hashtags,
    privacyStatus: input.privacyStatus,
    scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null,
    status: input.scheduledAt ? 'SCHEDULED' : 'PENDING',
  });

  return toPublishLogDTO(doc);
}

export async function publishProject(
  projectId: string,
  input: PublishProjectBody,
): Promise<PublishLogDTO[]> {
  const project = await ProjectModel.findById(projectId);
  if (!project) {
    throw new NotFoundError('Project', projectId);
  }

  if (!project.finalVideoUrl) {
    throw new BadRequestError(
      'Cannot publish before the project video is rendered (finalVideoUrl is missing)',
    );
  }

  const uniquePlatforms = Array.from(new Set(input.platforms));
  const connectedAccounts = await SocialAccountModel.find({
    platform: { $in: uniquePlatforms },
    isConnected: true,
  });
  const connectedPlatforms = new Set(connectedAccounts.map((acc) => acc.platform));
  const missingPlatforms = uniquePlatforms.filter((p) => !connectedPlatforms.has(p));

  if (missingPlatforms.length > 0) {
    throw new BadRequestError(
      `Selected platform(s) are not connected: ${missingPlatforms.join(', ')}`,
    );
  }

  const scheduledDate = input.scheduledAt ? new Date(input.scheduledAt) : null;
  const delayMs = scheduledDate ? Math.max(0, scheduledDate.getTime() - Date.now()) : 0;
  const initialStatus = delayMs > 0 ? 'SCHEDULED' : 'PENDING';

  const createdLogs: IPublishLog[] = [];
  for (const platform of uniquePlatforms) {
    const doc = await PublishLogModel.create({
      projectId: project._id,
      platform,
      captionTitle: input.captionTitle,
      description: input.description,
      hashtags: input.hashtags ?? [],
      privacyStatus: input.privacyStatus ?? 'public',
      scheduledAt: scheduledDate,
      status: initialStatus,
      errorMessage: null,
    });
    await enqueuePublishLog(doc, delayMs);
    createdLogs.push(doc);
  }

  return createdLogs.map(toPublishLogDTO);
}

export async function retryPublishLog(logId: string): Promise<PublishLogDTO> {
  const log = await PublishLogModel.findById(logId);
  if (!log) {
    throw new NotFoundError('PublishLog', logId);
  }

  const project = await ProjectModel.findById(log.projectId);
  if (!project || !project.finalVideoUrl) {
    throw new BadRequestError('Project rendered MP4 is missing');
  }

  const delayMs = log.scheduledAt
    ? Math.max(0, log.scheduledAt.getTime() - Date.now())
    : 0;

  log.status = delayMs > 0 ? 'SCHEDULED' : 'PENDING';
  log.errorMessage = null;
  await log.save();

  await enqueuePublishLog(log, delayMs);
  return toPublishLogDTO(log);
}
