import {
  AspectRatio,
  AttachedIngredient,
  JobDTO,
  MediaType,
  SceneDTO,
  SceneTake,
} from '@studio/shared-types';
import path from 'path';
import { Types } from 'mongoose';
import { getStorageService } from '../../config/storage';
import { BadRequestError, NotFoundError } from '../../shared/middleware/error-handler';
import {
  emitJobProgress,
  emitSceneTakeReady,
  emitSceneUpdated,
} from '../../shared/realtime/emitter';
import { assertProjectOwnership } from '../auth/ownership';
import { attachQueueJobId, createJobRecord } from '../jobs/job.service';
import { getAudioQueue, getVisualQueue } from '../pipeline/queues';
import { ProjectModel } from '../projects/project.model';
import { CharacterModel } from '../vault/character.model';
import { IngredientModel } from '../vault/ingredient.model';
import { SceneModel, toSceneDTO } from './scene.model';
import {
  GenerateTakesBody,
  RegenerateVisualBody,
  SelectTakeBody,
  UpdateSceneBody,
} from './scene.schema';

export interface UpdateSceneResult {
  scene: SceneDTO;
  jobs: JobDTO[];
}

export async function listScenesByProject(
  projectId: string,
  userId?: string,
): Promise<SceneDTO[]> {
  await assertProjectOwnership(projectId, userId);
  const docs = await SceneModel.find({ projectId: new Types.ObjectId(projectId) }).sort({
    orderIndex: 1,
  });
  return docs.map(toSceneDTO);
}

export async function getSceneById(sceneId: string, userId?: string): Promise<SceneDTO> {
  const doc = await SceneModel.findById(sceneId);
  if (!doc) {
    throw new NotFoundError('Scene', sceneId);
  }
  await assertProjectOwnership(doc.projectId, userId);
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

export async function regenerateSceneAudio(
  sceneId: string,
  userId?: string,
): Promise<UpdateSceneResult> {
  const sceneDoc = await SceneModel.findById(sceneId);
  if (!sceneDoc) {
    throw new NotFoundError('Scene', sceneId);
  }
  await assertProjectOwnership(sceneDoc.projectId, userId);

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
  promptOverride?: string;
  aspectRatioOverride?: AspectRatio;
  isTakeGeneration?: boolean;
  delayMs?: number;
}): Promise<JobDTO> {
  const {
    projectId,
    sceneId,
    orderIndex,
    customSeed,
    promptOverride,
    aspectRatioOverride,
    isTakeGeneration,
    delayMs = 0,
  } = params;

  const visualJob = await createJobRecord({
    projectId,
    sceneId,
    jobType: 'SCENE_GEN',
  });

  const qJob = await getVisualQueue().add(
    isTakeGeneration ? 'generate-scene-take' : 'generate-visual',
    {
      jobId: visualJob.id,
      projectId,
      sceneId,
      customSeed,
      promptOverride,
      aspectRatioOverride,
      isTakeGeneration,
    },
    delayMs > 0 ? { delay: delayMs } : undefined,
  );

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
  userId?: string,
): Promise<UpdateSceneResult> {
  const sceneDoc = await SceneModel.findById(sceneId);
  if (!sceneDoc) {
    throw new NotFoundError('Scene', sceneId);
  }
  await assertProjectOwnership(sceneDoc.projectId, userId);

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
  userId?: string,
): Promise<UpdateSceneResult> {
  const sceneDoc = await SceneModel.findById(sceneId);
  if (!sceneDoc) {
    throw new NotFoundError('Scene', sceneId);
  }
  await assertProjectOwnership(sceneDoc.projectId, userId);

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

async function syncTimelineClipMedia(params: {
  projectId: string;
  sceneId: string;
  mediaUrl: string;
  mediaType: MediaType;
  visualPrompt?: string;
}): Promise<void> {
  const project = await ProjectModel.findById(params.projectId);
  if (!project || !project.timeline) return;

  let changed = false;
  project.timeline.visualTrack = project.timeline.visualTrack.map((v) => {
    if (v.sceneId !== params.sceneId) return v;
    changed = true;
    return {
      ...v,
      mediaUrl: params.mediaUrl,
      mediaType: params.mediaType,
      ...(params.visualPrompt !== undefined
        ? { visualPrompt: params.visualPrompt }
        : {}),
    };
  });

  if (changed) {
    project.markModified('timeline');
    await project.save();
  }
}

async function buildReferenceAwarePrompt(
  basePrompt: string,
  attachedIngredients: AttachedIngredient[],
  userId?: string,
): Promise<{ prompt: string; preferredSeed?: number }> {
  if (attachedIngredients.length === 0) {
    return { prompt: basePrompt.trim() };
  }

  const charIds = attachedIngredients
    .filter((i) => i.refType === 'CHARACTER' && i.assetId && Types.ObjectId.isValid(i.assetId))
    .map((i) => new Types.ObjectId(i.assetId!));
  const ingIds = attachedIngredients
    .filter((i) => i.refType !== 'CHARACTER' && i.assetId && Types.ObjectId.isValid(i.assetId))
    .map((i) => new Types.ObjectId(i.assetId!));
  const userFilter = userId ? { userId: new Types.ObjectId(userId) } : {};

  const [chars, ings] = await Promise.all([
    charIds.length
      ? CharacterModel.find({ _id: { $in: charIds }, ...userFilter })
      : Promise.resolve([]),
    ingIds.length
      ? IngredientModel.find({ _id: { $in: ingIds }, ...userFilter })
      : Promise.resolve([]),
  ]);

  const charMap = new Map(chars.map((c) => [c._id.toString(), c]));
  const ingMap = new Map(ings.map((g) => [g._id.toString(), g]));

  const refNotes: string[] = [];
  let preferredSeed: number | undefined;

  for (const ing of attachedIngredients) {
    if (ing.refType === 'CHARACTER' && ing.assetId && charMap.has(ing.assetId)) {
      const c = charMap.get(ing.assetId)!;
      if (preferredSeed === undefined) preferredSeed = c.defaultSeed;
      refNotes.push(`${c.name}: ${c.visualDescription}`);
    } else if (ing.assetId && ingMap.has(ing.assetId)) {
      const g = ingMap.get(ing.assetId)!;
      refNotes.push(g.promptNotes ? `${g.name} (${g.promptNotes})` : g.name);
    } else {
      refNotes.push(ing.label);
    }
  }

  const combined = `${basePrompt.trim()}. Reference ingredients: ${refNotes.join('; ')}`;
  return { prompt: combined, preferredSeed };
}

export async function generateSceneTakes(
  sceneId: string,
  input: GenerateTakesBody,
  userId?: string,
): Promise<UpdateSceneResult> {
  const sceneDoc = await SceneModel.findById(sceneId);
  if (!sceneDoc) {
    throw new NotFoundError('Scene', sceneId);
  }
  await assertProjectOwnership(sceneDoc.projectId, userId);

  const projectId = sceneDoc.projectId.toString();
  const basePrompt = input.prompt?.trim() || sceneDoc.visualPrompt;
  const ingredients = input.attachedIngredients ?? [];

  sceneDoc.visualPrompt = basePrompt;
  sceneDoc.attachedIngredients = ingredients;
  await sceneDoc.save();

  const { prompt: enrichedPrompt, preferredSeed } =
    await buildReferenceAwarePrompt(basePrompt, ingredients, userId);

  const count = input.count ?? 2;
  const seedBase =
    preferredSeed ?? Math.floor(Math.random() * 700_000_000) + 10_000;

  const jobs: JobDTO[] = [];
  for (let i = 0; i < count; i += 1) {
    const variationSeed =
      seedBase + i * 137 + Math.floor(Math.random() * 41);
    const job = await enqueueSceneVisualJob({
      projectId,
      sceneId,
      orderIndex: sceneDoc.orderIndex,
      customSeed: variationSeed,
      promptOverride: enrichedPrompt,
      aspectRatioOverride: input.aspectRatio,
      isTakeGeneration: true,
      delayMs: i * 500, // Respect free-tier Pollinations rate limits
    });
    jobs.push(job);
  }

  return {
    scene: toSceneDTO(sceneDoc),
    jobs,
  };
}

export async function selectSceneTake(
  sceneId: string,
  input: SelectTakeBody,
  userId?: string,
): Promise<SceneDTO> {
  const sceneDoc = await SceneModel.findById(sceneId);
  if (!sceneDoc) {
    throw new NotFoundError('Scene', sceneId);
  }
  await assertProjectOwnership(sceneDoc.projectId, userId);

  const take = sceneDoc.takes.find((t) => t.id === input.takeId);
  if (!take) {
    throw new NotFoundError('SceneTake', input.takeId);
  }

  sceneDoc.mediaUrl = take.url;
  sceneDoc.mediaType = take.mediaType ?? 'image';
  sceneDoc.seed = take.seed;
  if (take.prompt) {
    sceneDoc.visualPrompt = take.prompt;
  }
  sceneDoc.status = 'MEDIA_READY';
  await sceneDoc.save();

  const projectId = sceneDoc.projectId.toString();
  await syncTimelineClipMedia({
    projectId,
    sceneId,
    mediaUrl: sceneDoc.mediaUrl,
    mediaType: sceneDoc.mediaType,
    visualPrompt: sceneDoc.visualPrompt,
  });

  const dto = toSceneDTO(sceneDoc);
  emitSceneUpdated({
    projectId,
    sceneId: dto.id,
    status: dto.status,
  });

  return dto;
}

export async function attachMediaToScene(
  sceneId: string,
  file: Express.Multer.File | undefined,
  userId?: string,
): Promise<SceneDTO> {
  if (!file) {
    throw new BadRequestError('No media file uploaded');
  }

  const extLower = path.extname(file.originalname || '').toLowerCase();
  const mime = (file.mimetype || '').toLowerCase();
  const isVideo =
    mime.startsWith('video/') || extLower === '.mp4' || extLower === '.webm';
  const safeExt = isVideo
    ? extLower === '.webm' || mime.includes('webm')
      ? 'webm'
      : 'mp4'
    : extLower === '.png' || mime.includes('png')
      ? 'png'
      : extLower === '.webp' || mime.includes('webp')
        ? 'webp'
        : 'jpg';

  const sceneDoc = await SceneModel.findById(sceneId);
  if (!sceneDoc) {
    throw new NotFoundError('Scene', sceneId);
  }
  await assertProjectOwnership(sceneDoc.projectId, userId);

  const projectId = sceneDoc.projectId.toString();
  const storageKey = `projects/${projectId}/visuals/custom_${sceneDoc.orderIndex}_${Date.now()}.${safeExt}`;
  const mediaUrl = await getStorageService().saveFile(file.buffer, storageKey);
  const mediaType: MediaType = isVideo ? 'video' : 'image';

  const newTake = {
    id: `take_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    url: mediaUrl,
    mediaType,
    prompt: sceneDoc.visualPrompt,
    seed: sceneDoc.seed ?? 0,
    createdAt: new Date(),
  };

  sceneDoc.takes.unshift(newTake);
  sceneDoc.mediaUrl = mediaUrl;
  sceneDoc.mediaType = mediaType;
  sceneDoc.mediaProvider = 'custom_upload';
  sceneDoc.status = 'MEDIA_READY';
  await sceneDoc.save();

  await syncTimelineClipMedia({
    projectId,
    sceneId,
    mediaUrl,
    mediaType,
  });

  const dto = toSceneDTO(sceneDoc);
  const takeDto: SceneTake = {
    id: newTake.id,
    url: newTake.url,
    mediaType: newTake.mediaType,
    prompt: newTake.prompt,
    seed: newTake.seed,
    createdAt: newTake.createdAt.toISOString(),
  };

  emitSceneTakeReady({
    projectId,
    sceneId: dto.id,
    take: takeDto,
    timestamp: new Date().toISOString(),
  });
  emitSceneUpdated({
    projectId,
    sceneId: dto.id,
    status: dto.status,
  });

  return dto;
}
