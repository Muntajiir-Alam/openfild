import { JobDTO, SceneDTO } from '@studio/shared-types';
import { Types } from 'mongoose';
import { NotFoundError } from '../../shared/middleware/error-handler';
import { emitJobProgress, emitSceneUpdated } from '../../shared/realtime/emitter';
import { attachQueueJobId, createJobRecord } from '../jobs/job.service';
import { getAudioQueue, getVisualQueue } from '../pipeline/queues';
import { SceneModel, toSceneDTO } from './scene.model';
import { RegenerateVisualBody, UpdateSceneBody } from './scene.schema';

export interface UpdateSceneResult {
  scene: SceneDTO;
  jobs: JobDTO[];
}

export async function listScenesByProject(projectId: string): Promise<SceneDTO[]> {
  const docs = await SceneModel.find({ projectId: new Types.ObjectId(projectId) }).sort({
    orderIndex: 1,
  });
  return docs.map(toSceneDTO);
}

export async function getSceneById(sceneId: string): Promise<SceneDTO> {
  const doc = await SceneModel.findById(sceneId);
  if (!doc) {
    throw new NotFoundError('Scene', sceneId);
  }
  return toSceneDTO(doc);
}

export async function enqueueSceneAudioJob(params: {
  projectId: string;
  sceneId: string;
  orderIndex: number;
}): Promise<JobDTO> {
  const { projectId, sceneId, orderIndex } = params;

  const ttsJob = await createJobRecord({
    projectId,
    sceneId,
    jobType: 'TTS',
  });

  const qJob = await getAudioQueue().add('generate-tts', {
    jobId: ttsJob.id,
    projectId,
    sceneId,
  });

  if (qJob.id) {
    await attachQueueJobId(ttsJob.id, qJob.id);
    ttsJob.queueJobId = qJob.id;
  }

  emitJobProgress({
    jobId: ttsJob.id,
    queueJobId: ttsJob.queueJobId,
    projectId,
    sceneId,
    jobType: 'TTS',
    status: 'QUEUED',
    progress: 0,
    message: `Queued TTS for Scene #${orderIndex}`,
    timestamp: new Date().toISOString(),
  });

  return ttsJob;
}

export async function regenerateSceneAudio(sceneId: string): Promise<UpdateSceneResult> {
  const sceneDoc = await SceneModel.findById(sceneId);
  if (!sceneDoc) {
    throw new NotFoundError('Scene', sceneId);
  }

  const projectId = sceneDoc.projectId.toString();
  const ttsJob = await enqueueSceneAudioJob({
    projectId,
    sceneId,
    orderIndex: sceneDoc.orderIndex,
  });

  return {
    scene: toSceneDTO(sceneDoc),
    jobs: [ttsJob],
  };
}

export async function enqueueSceneVisualJob(params: {
  projectId: string;
  sceneId: string;
  orderIndex: number;
  customSeed?: number;
}): Promise<JobDTO> {
  const { projectId, sceneId, orderIndex, customSeed } = params;

  const visualJob = await createJobRecord({
    projectId,
    sceneId,
    jobType: 'SCENE_GEN',
  });

  const qJob = await getVisualQueue().add('generate-visual', {
    jobId: visualJob.id,
    projectId,
    sceneId,
    customSeed,
  });

  if (qJob.id) {
    await attachQueueJobId(visualJob.id, qJob.id);
    visualJob.queueJobId = qJob.id;
  }

  emitJobProgress({
    jobId: visualJob.id,
    queueJobId: visualJob.queueJobId,
    projectId,
    sceneId,
    jobType: 'SCENE_GEN',
    status: 'QUEUED',
    progress: 0,
    message: `Queued visual generation for Scene #${orderIndex}`,
    timestamp: new Date().toISOString(),
  });

  return visualJob;
}

export async function regenerateSceneVisual(
  sceneId: string,
  input: RegenerateVisualBody = {},
): Promise<UpdateSceneResult> {
  const sceneDoc = await SceneModel.findById(sceneId);
  if (!sceneDoc) {
    throw new NotFoundError('Scene', sceneId);
  }

  const projectId = sceneDoc.projectId.toString();

  if (input.visualPrompt !== undefined) {
    sceneDoc.visualPrompt = input.visualPrompt;
    await sceneDoc.save();
  }

  const visualJob = await enqueueSceneVisualJob({
    projectId,
    sceneId,
    orderIndex: sceneDoc.orderIndex,
    customSeed: input.seed,
  });

  const dto = toSceneDTO(sceneDoc);
  emitSceneUpdated({
    projectId,
    sceneId: dto.id,
    status: dto.status,
  });

  return {
    scene: dto,
    jobs: [visualJob],
  };
}

export async function updateScene(
  sceneId: string,
  input: UpdateSceneBody,
): Promise<UpdateSceneResult> {
  const sceneDoc = await SceneModel.findById(sceneId);
  if (!sceneDoc) {
    throw new NotFoundError('Scene', sceneId);
  }

  if (input.narrationText !== undefined) {
    sceneDoc.narrationText = input.narrationText;
  }
  if (input.visualPrompt !== undefined) {
    sceneDoc.visualPrompt = input.visualPrompt;
  }
  if (input.cameraMotion !== undefined) {
    sceneDoc.cameraMotion = input.cameraMotion;
  }
  if (input.mood !== undefined) {
    sceneDoc.mood = input.mood;
  }
  if (input.estimatedDurationSec !== undefined) {
    sceneDoc.estimatedDurationSec = input.estimatedDurationSec;
  }
  if (input.characterSheetIds !== undefined) {
    sceneDoc.characterSheetIds = input.characterSheetIds;
  }

  const jobs: JobDTO[] = [];
  const projectId = sceneDoc.projectId.toString();

  if (input.regenerate) {
    const type = input.regenerateType ?? 'VISUAL';

    if (type === 'AUDIO' || type === 'BOTH') {
      sceneDoc.status = 'PENDING';
      const ttsJob = await createJobRecord({
        projectId,
        sceneId,
        jobType: 'TTS',
      });
      const qJob = await getAudioQueue().add('regenerate-tts', {
        jobId: ttsJob.id,
        projectId,
        sceneId,
      });
      if (qJob.id) {
        await attachQueueJobId(ttsJob.id, qJob.id);
        ttsJob.queueJobId = qJob.id;
      }
      jobs.push(ttsJob);
      emitJobProgress({
        jobId: ttsJob.id,
        queueJobId: ttsJob.queueJobId,
        projectId,
        sceneId,
        jobType: 'TTS',
        status: 'QUEUED',
        progress: 0,
        message: `Queued TTS regeneration for scene #${sceneDoc.orderIndex + 1}`,
        timestamp: new Date().toISOString(),
      });
    }

    if (type === 'VISUAL' || type === 'BOTH') {
      if (type === 'VISUAL' && sceneDoc.audioUrl) {
        sceneDoc.status = 'AUDIO_READY';
      } else {
        sceneDoc.status = 'PENDING';
      }
      const visualJob = await createJobRecord({
        projectId,
        sceneId,
        jobType: 'SCENE_GEN',
      });
      const qJob = await getVisualQueue().add('regenerate-visual', {
        jobId: visualJob.id,
        projectId,
        sceneId,
      });
      if (qJob.id) {
        await attachQueueJobId(visualJob.id, qJob.id);
        visualJob.queueJobId = qJob.id;
      }
      jobs.push(visualJob);
      emitJobProgress({
        jobId: visualJob.id,
        queueJobId: visualJob.queueJobId,
        projectId,
        sceneId,
        jobType: 'SCENE_GEN',
        status: 'QUEUED',
        progress: 0,
        message: `Queued visual regeneration for scene #${sceneDoc.orderIndex + 1}`,
        timestamp: new Date().toISOString(),
      });
    }
  }

  await sceneDoc.save();

  const dto = toSceneDTO(sceneDoc);
  emitSceneUpdated({
    projectId,
    sceneId: dto.id,
    status: dto.status,
  });

  return { scene: dto, jobs };
}
