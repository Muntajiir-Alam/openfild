import { JobDTO, ProjectDTO, ProjectDetailDTO } from '@studio/shared-types';
import { Types } from 'mongoose';
import { BadRequestError, NotFoundError } from '../../shared/middleware/error-handler';
import { emitJobProgress, emitProjectUpdated } from '../../shared/realtime/emitter';
import { JobModel, toJobDTO } from '../jobs/job.model';
import { attachQueueJobId, createJobRecord } from '../jobs/job.service';
import { getRenderQueue, getScriptQueue, getThumbnailQueue } from '../pipeline/queues';
import { PublishLogModel, toPublishLogDTO } from '../publish/publish-log.model';
import { SceneModel, toSceneDTO } from '../scenes/scene.model';
import { enqueueSceneAudioJob, enqueueSceneVisualJob } from '../scenes/scene.service';
import { ProjectModel, toProjectDTO } from './project.model';
import {
  CreateProjectBody,
  GenerateAudioBody,
  GenerateThumbnailBody,
  GenerateVisualsBody,
  UpdateAudioSettingsBody,
  UpdateProjectBody,
} from './project.schema';

export async function listProjects(): Promise<ProjectDTO[]> {
  const docs = await ProjectModel.find().sort({ createdAt: -1 }).limit(50);
  return docs.map(toProjectDTO);
}

export async function createProject(input: CreateProjectBody): Promise<ProjectDetailDTO> {
  const projectDoc = await ProjectModel.create({
    title: input.title,
    rawScript: input.rawScript,
    stylePreset: input.stylePreset,
    aspectRatio: input.aspectRatio,
    voiceId: input.voiceId,
    voiceSpeed: input.voiceSpeed ?? '+5%',
    bgmUrl: input.bgmUrl ?? null,
    bgmVolume: input.bgmVolume ?? 0.2,
    brandKitId: input.brandKitId ? new Types.ObjectId(input.brandKitId) : null,
    characterIds: (input.characterIds ?? []).map((id) => new Types.ObjectId(id)),
    status: 'DRAFT',
    finalVideoUrl: null,
  });

  return {
    project: toProjectDTO(projectDoc),
    scenes: [],
    jobs: [],
    publishLogs: [],
  };
}

export async function triggerScriptAnalysis(projectId: string): Promise<JobDTO> {
  const projectDoc = await ProjectModel.findById(projectId);
  if (!projectDoc) {
    throw new NotFoundError('Project', projectId);
  }

  const previousStatus = projectDoc.status === 'ANALYZING' ? 'DRAFT' : projectDoc.status;
  projectDoc.status = 'ANALYZING';
  await projectDoc.save();

  const job = await createJobRecord({
    projectId,
    sceneId: null,
    jobType: 'SCRIPT_PARSE',
  });

  const queueJob = await getScriptQueue().add('parse-script', {
    jobId: job.id,
    projectId,
    previousStatus,
  });

  if (queueJob.id) {
    await attachQueueJobId(job.id, queueJob.id);
    job.queueJobId = queueJob.id;
  }

  emitProjectUpdated({
    projectId,
    status: 'ANALYZING',
    finalVideoUrl: projectDoc.finalVideoUrl,
  });

  emitJobProgress({
    jobId: job.id,
    queueJobId: job.queueJobId,
    projectId,
    sceneId: null,
    jobType: 'SCRIPT_PARSE',
    status: 'QUEUED',
    progress: 0,
    message: 'Queued Stage 1 Script Analyzer job',
    timestamp: new Date().toISOString(),
  });

  return job;
}

export async function triggerProjectAudioGeneration(
  projectId: string,
  options: GenerateAudioBody = { onlyMissing: false },
): Promise<{ queuedCount: number; jobs: JobDTO[] }> {
  const projectDoc = await ProjectModel.findById(projectId);
  if (!projectDoc) {
    throw new NotFoundError('Project', projectId);
  }

  const filter: Record<string, unknown> = {
    projectId: new Types.ObjectId(projectId),
  };
  if (options.onlyMissing) {
    filter.audioUrl = null;
  }

  const scenes = await SceneModel.find(filter).sort({ orderIndex: 1 });
  if (scenes.length === 0) {
    const totalScenes = await SceneModel.countDocuments({
      projectId: new Types.ObjectId(projectId),
    });
    if (totalScenes === 0) {
      throw new BadRequestError('Cannot generate audio for a project with zero scenes');
    }
    return { queuedCount: 0, jobs: [] };
  }

  if (projectDoc.status === 'DRAFT' || projectDoc.status === 'REVIEW') {
    projectDoc.status = 'GENERATING';
    await projectDoc.save();
    emitProjectUpdated({
      projectId,
      status: 'GENERATING',
      finalVideoUrl: projectDoc.finalVideoUrl,
    });
  }

  const jobs = await Promise.all(
    scenes.map((scene) =>
      enqueueSceneAudioJob({
        projectId,
        sceneId: scene._id.toString(),
        orderIndex: scene.orderIndex,
      }),
    ),
  );

  return {
    queuedCount: jobs.length,
    jobs,
  };
}

export async function triggerProjectVisualsGeneration(
  projectId: string,
  options: GenerateVisualsBody = { onlyMissing: false },
): Promise<{ queuedCount: number; queuedJobIds: string[]; jobs: JobDTO[] }> {
  const projectDoc = await ProjectModel.findById(projectId);
  if (!projectDoc) {
    throw new NotFoundError('Project', projectId);
  }

  const filter: Record<string, unknown> = {
    projectId: new Types.ObjectId(projectId),
  };
  if (options.onlyMissing) {
    filter.mediaUrl = null;
  }

  const scenes = await SceneModel.find(filter).sort({ orderIndex: 1 });
  if (scenes.length === 0) {
    const totalScenes = await SceneModel.countDocuments({
      projectId: new Types.ObjectId(projectId),
    });
    if (totalScenes === 0) {
      throw new BadRequestError('Cannot generate visuals for a project with zero scenes');
    }
    return { queuedCount: 0, queuedJobIds: [], jobs: [] };
  }

  if (projectDoc.status === 'DRAFT' || projectDoc.status === 'REVIEW') {
    projectDoc.status = 'GENERATING';
    await projectDoc.save();
    emitProjectUpdated({
      projectId,
      status: 'GENERATING',
      finalVideoUrl: projectDoc.finalVideoUrl,
    });
  }

  const jobs = await Promise.all(
    scenes.map((scene) =>
      enqueueSceneVisualJob({
        projectId,
        sceneId: scene._id.toString(),
        orderIndex: scene.orderIndex,
      }),
    ),
  );

  return {
    queuedCount: jobs.length,
    queuedJobIds: jobs.map((job) => job.id),
    jobs,
  };
}

export async function getProjectDetail(projectId: string): Promise<ProjectDetailDTO> {
  const projectDoc = await ProjectModel.findById(projectId);
  if (!projectDoc) {
    throw new NotFoundError('Project', projectId);
  }

  const objectId = new Types.ObjectId(projectId);
  const [sceneDocs, jobDocs, publishDocs] = await Promise.all([
    SceneModel.find({ projectId: objectId }).sort({ orderIndex: 1 }),
    JobModel.find({ projectId: objectId }).sort({ createdAt: -1 }).limit(100),
    PublishLogModel.find({ projectId: objectId }).sort({ createdAt: -1 }),
  ]);

  return {
    project: toProjectDTO(projectDoc),
    scenes: sceneDocs.map(toSceneDTO),
    jobs: jobDocs.map(toJobDTO),
    publishLogs: publishDocs.map(toPublishLogDTO),
  };
}

export async function updateProject(
  projectId: string,
  input: UpdateProjectBody,
): Promise<ProjectDTO> {
  const updated = await ProjectModel.findByIdAndUpdate(
    projectId,
    { $set: input },
    { new: true, runValidators: true },
  );

  if (!updated) {
    throw new NotFoundError('Project', projectId);
  }

  const dto = toProjectDTO(updated);
  emitProjectUpdated({
    projectId: dto.id,
    status: dto.status,
    finalVideoUrl: dto.finalVideoUrl,
  });
  return dto;
}

export async function deleteProject(projectId: string): Promise<{ id: string }> {
  const deleted = await ProjectModel.findByIdAndDelete(projectId);
  if (!deleted) {
    throw new NotFoundError('Project', projectId);
  }

  const objectId = new Types.ObjectId(projectId);
  await Promise.all([
    SceneModel.deleteMany({ projectId: objectId }),
    JobModel.deleteMany({ projectId: objectId }),
    PublishLogModel.deleteMany({ projectId: objectId }),
  ]);

  return { id: projectId };
}

export async function triggerProjectRender(projectId: string) {
  const projectDoc = await ProjectModel.findById(projectId);
  if (!projectDoc) {
    throw new NotFoundError('Project', projectId);
  }

  const scenes = await SceneModel.find({
    projectId: new Types.ObjectId(projectId),
  }).sort({ orderIndex: 1 });

  if (scenes.length === 0) {
    throw new BadRequestError('Cannot render a project with zero scenes');
  }

  const missingAudio = scenes.filter((s) => !s.audioUrl).map((s) => `#${s.orderIndex}`);
  const missingVisuals = scenes.filter((s) => !s.mediaUrl).map((s) => `#${s.orderIndex}`);

  if (missingAudio.length > 0 || missingVisuals.length > 0) {
    const reasons: string[] = [];
    if (missingAudio.length > 0) {
      reasons.push(`missing audio for scene(s) ${missingAudio.join(', ')}`);
    }
    if (missingVisuals.length > 0) {
      reasons.push(`missing visual for scene(s) ${missingVisuals.join(', ')}`);
    }
    throw new BadRequestError(`Project is not ready to render: ${reasons.join('; ')}`);
  }

  projectDoc.status = 'RENDERING';
  await projectDoc.save();

  const job = await createJobRecord({
    projectId,
    sceneId: null,
    jobType: 'RENDER',
  });

  const queueJob = await getRenderQueue().add('render-video', {
    jobId: job.id,
    projectId,
  });

  if (queueJob.id) {
    await attachQueueJobId(job.id, queueJob.id);
    job.queueJobId = queueJob.id;
  }

  emitProjectUpdated({
    projectId,
    status: 'RENDERING',
    finalVideoUrl: projectDoc.finalVideoUrl,
  });

  emitJobProgress({
    jobId: job.id,
    queueJobId: job.queueJobId,
    projectId,
    sceneId: null,
    jobType: 'RENDER',
    status: 'QUEUED',
    progress: 0,
    message: 'Queued Remotion 1080p MP4 render job',
    timestamp: new Date().toISOString(),
  });

  return job;
}

export async function triggerProjectThumbnailGeneration(
  projectId: string,
  input: GenerateThumbnailBody = {},
): Promise<JobDTO> {
  const projectDoc = await ProjectModel.findById(projectId);
  if (!projectDoc) {
    throw new NotFoundError('Project', projectId);
  }

  const scenes = await SceneModel.find({
    projectId: new Types.ObjectId(projectId),
  }).sort({ orderIndex: 1 });

  const targetScene =
    (input.sceneId
      ? scenes.find((s) => s._id.toString() === input.sceneId && Boolean(s.mediaUrl))
      : undefined) ?? scenes.find((s) => Boolean(s.mediaUrl));

  if (!targetScene || !targetScene.mediaUrl) {
    throw new BadRequestError(
      'Cannot generate thumbnail before at least one scene has a generated visual',
    );
  }

  const job = await createJobRecord({
    projectId,
    sceneId: targetScene._id.toString(),
    jobType: 'THUMBNAIL',
  });

  const queueJob = await getThumbnailQueue().add('render-thumbnail', {
    jobId: job.id,
    projectId,
    sceneId: targetScene._id.toString(),
    headlineText: input.headlineText,
    badgeText: input.badgeText,
  });

  if (queueJob.id) {
    await attachQueueJobId(job.id, queueJob.id);
    job.queueJobId = queueJob.id;
  }

  emitJobProgress({
    jobId: job.id,
    queueJobId: job.queueJobId,
    projectId,
    sceneId: targetScene._id.toString(),
    jobType: 'THUMBNAIL',
    status: 'QUEUED',
    progress: 0,
    message: 'Queued Remotion renderStill thumbnail job',
    timestamp: new Date().toISOString(),
  });

  return job;
}

export async function updateProjectAudioSettings(
  projectId: string,
  input: UpdateAudioSettingsBody,
): Promise<ProjectDTO> {
  const updates: Record<string, unknown> = {};
  if (input.bgmUrl !== undefined) {
    updates.bgmUrl = input.bgmUrl;
  }
  if (input.bgmVolume !== undefined) {
    updates.bgmVolume = input.bgmVolume;
  }

  const updated = await ProjectModel.findByIdAndUpdate(
    projectId,
    { $set: updates },
    { new: true, runValidators: true },
  );

  if (!updated) {
    throw new NotFoundError('Project', projectId);
  }

  const dto = toProjectDTO(updated);
  emitProjectUpdated({
    projectId: dto.id,
    status: dto.status,
    finalVideoUrl: dto.finalVideoUrl,
  });
  return dto;
}
