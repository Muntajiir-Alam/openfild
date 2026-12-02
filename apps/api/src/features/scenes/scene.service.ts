import {
  AspectRatio,
  AttachedIngredient,
  JobDTO,
  MediaType,
  SceneDTO,
  SceneTake,
} from '@studio/shared-types';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { Types } from 'mongoose';
import { getStorageService } from '../../config/storage';
import { BadRequestError, NotFoundError } from '../../shared/middleware/error-handler';
import {
  emitJobProgress,
  emitProjectUpdated,
  emitSceneTakeReady,
  emitSceneUpdated,
} from '../../shared/realtime/emitter';
import { assertProjectOwnership, findOwnedProject } from '../auth/ownership';
import { attachQueueJobId, createJobRecord } from '../jobs/job.service';
import { getAudioQueue, getVisualQueue } from '../pipeline/queues';
import {
  buildProportionalWordTimestamps,
  probeAudioDurationMs,
} from '../pipeline/tts.service';
import {
  downloadAndNormalizeCrawledVideo,
  generateLocalMotionVideoClip,
  searchFreeStockVideos,
} from '../pipeline/videoCrawler.service';
import { ProjectModel } from '../projects/project.model';
import { CharacterModel } from '../vault/character.model';
import { IngredientModel } from '../vault/ingredient.model';
import { SceneModel, toSceneDTO } from './scene.model';
import {
  AssignMediaBody,
  CrawlVideoBody,
  CreateSceneBody,
  GenerateTakesBody,
  RegenerateVisualBody,
  ReorderScenesBody,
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
  if (input.voiceIdOverride !== undefined) {
    sceneDoc.voiceIdOverride = input.voiceIdOverride?.trim() || null;
  }
  if (input.attachedIngredients !== undefined) {
    sceneDoc.attachedIngredients = input.attachedIngredients;
  }
  if (input.mediaUrl !== undefined) {
    sceneDoc.mediaUrl = input.mediaUrl;
    if (input.mediaType !== undefined) {
      sceneDoc.mediaType = input.mediaType;
    }
    if (input.mediaUrl && sceneDoc.status === 'PENDING') {
      sceneDoc.status = 'MEDIA_READY';
    }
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

export async function createScene(
  projectId: string,
  input: CreateSceneBody,
  userId?: string,
): Promise<SceneDTO> {
  const project = await findOwnedProject(projectId, userId);
  const existing = await SceneModel.find({
    projectId: project._id,
  }).sort({ orderIndex: 1 });

  const targetOrderIndex =
    input.insertAtIndex !== undefined
      ? Math.max(1, Math.min(existing.length + 1, input.insertAtIndex))
      : existing.length + 1;

  if (targetOrderIndex <= existing.length) {
    await SceneModel.updateMany(
      { projectId: project._id, orderIndex: { $gte: targetOrderIndex } },
      { $inc: { orderIndex: 1 } },
    );
  }

  const created = await SceneModel.create({
    projectId: project._id,
    orderIndex: targetOrderIndex,
    narrationText: input.narrationText,
    visualPrompt: input.visualPrompt,
    cameraMotion: input.cameraMotion ?? 'zoom_in',
    mood: input.mood ?? null,
    estimatedDurationSec: input.estimatedDurationSec ?? 4,
    voiceIdOverride: input.voiceIdOverride ?? null,
    status: 'PENDING',
  });

  if (project.status === 'DRAFT' || project.status === 'DONE') {
    project.status = 'REVIEW';
  }
  if (project.timeline) {
    const fps = project.timeline.fps || 30;
    const durationInFrames = Math.max(30, Math.round((created.estimatedDurationSec ?? 4) * fps));
    const endFrame = project.timeline.totalDurationInFrames || 0;
    const sceneIdStr = created._id.toString();
    project.timeline.visualTrack.push({
      id: `v_${sceneIdStr}`,
      sceneId: sceneIdStr,
      orderIndex: created.orderIndex,
      startFrame: endFrame,
      durationInFrames,
      mediaUrl: null,
      mediaType: 'image',
      cameraMotion: created.cameraMotion,
      transition: 'crossfade',
      visualPrompt: created.visualPrompt,
    });
    project.timeline.audioTrack.push({
      id: `a_${sceneIdStr}`,
      sceneId: sceneIdStr,
      startFrame: endFrame,
      durationInFrames,
      audioUrl: null,
      volume: 1,
      narrationText: created.narrationText,
    });
    project.timeline.captionTrack.segments.push({
      id: `c_${sceneIdStr}`,
      sceneId: sceneIdStr,
      startFrame: endFrame,
      durationInFrames,
      wordTimestamps: [],
      text: created.narrationText,
    });
    project.timeline.totalDurationInFrames = endFrame + durationInFrames;
    project.markModified('timeline');
  }
  await project.save();

  emitProjectUpdated({
    projectId,
    status: project.status,
    finalVideoUrl: project.finalVideoUrl,
  });

  return toSceneDTO(created);
}

export async function duplicateScene(
  sceneId: string,
  userId?: string,
): Promise<SceneDTO> {
  const source = await SceneModel.findById(sceneId);
  if (!source) {
    throw new NotFoundError('Scene', sceneId);
  }
  const projectId = source.projectId.toString();
  const project = await findOwnedProject(projectId, userId);

  const nextOrder = source.orderIndex + 1;
  await SceneModel.updateMany(
    { projectId: source.projectId, orderIndex: { $gte: nextOrder } },
    { $inc: { orderIndex: 1 } },
  );

  const copy = await SceneModel.create({
    projectId: source.projectId,
    orderIndex: nextOrder,
    narrationText: source.narrationText,
    visualPrompt: source.visualPrompt,
    cameraMotion: source.cameraMotion,
    mood: source.mood,
    estimatedDurationSec: source.estimatedDurationSec,
    characterSheetIds: source.characterSheetIds,
    voiceIdOverride: source.voiceIdOverride ?? null,
    audioUrl: source.audioUrl,
    wordTimestamps: source.wordTimestamps,
    durationMs: source.durationMs,
    mediaUrl: source.mediaUrl,
    mediaProvider: source.mediaProvider,
    mediaType: source.mediaType ?? 'image',
    seed: source.seed,
    takes: source.takes ?? [],
    attachedIngredients: source.attachedIngredients ?? [],
    status: source.status,
  });

  if (project.timeline) {
    project.timeline = null;
    await project.save();
  }

  emitProjectUpdated({
    projectId,
    status: project.status,
    finalVideoUrl: project.finalVideoUrl,
  });

  return toSceneDTO(copy);
}

export async function deleteScene(
  sceneId: string,
  userId?: string,
): Promise<{ id: string }> {
  const sceneDoc = await SceneModel.findById(sceneId);
  if (!sceneDoc) {
    throw new NotFoundError('Scene', sceneId);
  }
  const projectId = sceneDoc.projectId.toString();
  const project = await findOwnedProject(projectId, userId);

  await SceneModel.findByIdAndDelete(sceneId);

  const remaining = await SceneModel.find({ projectId: sceneDoc.projectId }).sort({
    orderIndex: 1,
  });
  if (remaining.length > 0) {
    await SceneModel.bulkWrite(
      remaining.map((doc, idx) => ({
        updateOne: {
          filter: { _id: doc._id },
          update: { $set: { orderIndex: idx + 1 } },
        },
      })),
    );
  }

  if (project.timeline) {
    const filteredVisuals = project.timeline.visualTrack.filter(
      (v) => v.sceneId !== sceneId,
    );
    let cursor = 0;
    const rebuiltVisuals = filteredVisuals.map((v, idx) => {
      const clip = { ...v, orderIndex: idx + 1, startFrame: cursor };
      cursor += v.durationInFrames;
      return clip;
    });
    const frameByScene = new Map(rebuiltVisuals.map((v) => [v.sceneId, v.startFrame]));
    project.timeline.visualTrack = rebuiltVisuals;
    project.timeline.audioTrack = project.timeline.audioTrack
      .filter((a) => a.sceneId !== sceneId)
      .map((a) => ({ ...a, startFrame: frameByScene.get(a.sceneId) ?? a.startFrame }));
    project.timeline.captionTrack.segments = project.timeline.captionTrack.segments
      .filter((c) => c.sceneId !== sceneId)
      .map((c) => ({ ...c, startFrame: frameByScene.get(c.sceneId) ?? c.startFrame }));
    project.timeline.sfxTrack = project.timeline.sfxTrack.filter(
      (s) => s.sceneId !== sceneId,
    );
    project.timeline.widgetTrack = (project.timeline.widgetTrack ?? []).filter(
      (w) => w.sceneId !== sceneId,
    );
    project.timeline.totalDurationInFrames = cursor;
    project.markModified('timeline');
    await project.save();
  }

  emitProjectUpdated({
    projectId,
    status: project.status,
    finalVideoUrl: project.finalVideoUrl,
  });

  return { id: sceneId };
}

export async function reorderProjectScenes(
  projectId: string,
  input: ReorderScenesBody,
  userId?: string,
): Promise<SceneDTO[]> {
  const project = await findOwnedProject(projectId, userId);
  const existing = await SceneModel.find({ projectId: project._id }).sort({
    orderIndex: 1,
  });
  const byId = new Map(existing.map((s) => [s._id.toString(), s]));

  const orderedIds: string[] = [];
  for (const id of input.orderedSceneIds) {
    if (byId.has(id) && !orderedIds.includes(id)) {
      orderedIds.push(id);
    }
  }
  for (const s of existing) {
    const sid = s._id.toString();
    if (!orderedIds.includes(sid)) {
      orderedIds.push(sid);
    }
  }

  await SceneModel.bulkWrite(
    orderedIds.map((sid, idx) => ({
      updateOne: {
        filter: { _id: new Types.ObjectId(sid), projectId: project._id },
        update: { $set: { orderIndex: idx + 1 } },
      },
    })),
  );

  if (project.timeline) {
    const clipByScene = new Map(
      project.timeline.visualTrack.map((v) => [v.sceneId, v]),
    );
    let cursor = 0;
    const reorderedVisuals = orderedIds
      .map((sid, idx) => {
        const clip = clipByScene.get(sid);
        if (!clip) return null;
        const updated = { ...clip, orderIndex: idx + 1, startFrame: cursor };
        cursor += clip.durationInFrames;
        return updated;
      })
      .filter((item): item is NonNullable<typeof item> => Boolean(item));
    const startMap = new Map(reorderedVisuals.map((v) => [v.sceneId, v.startFrame]));
    project.timeline.visualTrack = reorderedVisuals;
    project.timeline.audioTrack = project.timeline.audioTrack.map((a) => ({
      ...a,
      startFrame: startMap.get(a.sceneId) ?? a.startFrame,
    }));
    project.timeline.captionTrack.segments = project.timeline.captionTrack.segments.map(
      (c) => ({
        ...c,
        startFrame: startMap.get(c.sceneId) ?? c.startFrame,
      }),
    );
    project.timeline.totalDurationInFrames = cursor;
    project.markModified('timeline');
    await project.save();
  }

  const updatedDocs = await SceneModel.find({ projectId: project._id }).sort({
    orderIndex: 1,
  });
  emitProjectUpdated({
    projectId,
    status: project.status,
    finalVideoUrl: project.finalVideoUrl,
  });
  return updatedDocs.map(toSceneDTO);
}

export async function deleteSceneTake(
  sceneId: string,
  takeId: string,
  userId?: string,
): Promise<SceneDTO> {
  const sceneDoc = await SceneModel.findById(sceneId);
  if (!sceneDoc) {
    throw new NotFoundError('Scene', sceneId);
  }
  await assertProjectOwnership(sceneDoc.projectId, userId);

  const removed = sceneDoc.takes.find((t) => t.id === takeId);
  if (!removed) {
    throw new NotFoundError('SceneTake', takeId);
  }

  sceneDoc.takes = sceneDoc.takes.filter((t) => t.id !== takeId);
  if (sceneDoc.mediaUrl === removed.url) {
    const fallback = sceneDoc.takes[0];
    sceneDoc.mediaUrl = fallback ? fallback.url : null;
    sceneDoc.mediaType = fallback ? fallback.mediaType : 'image';
    if (!fallback && sceneDoc.status === 'MEDIA_READY') {
      sceneDoc.status = sceneDoc.audioUrl ? 'AUDIO_READY' : 'PENDING';
    }
  }
  await sceneDoc.save();

  const dto = toSceneDTO(sceneDoc);
  emitSceneUpdated({
    projectId: sceneDoc.projectId.toString(),
    sceneId: dto.id,
    status: dto.status,
  });
  return dto;
}

export async function assignMediaToScene(
  sceneId: string,
  input: AssignMediaBody,
  userId?: string,
): Promise<SceneDTO> {
  const sceneDoc = await SceneModel.findById(sceneId);
  if (!sceneDoc) {
    throw new NotFoundError('Scene', sceneId);
  }
  await assertProjectOwnership(sceneDoc.projectId, userId);

  const mediaType: MediaType =
    input.mediaType ?? (/\.(mp4|webm|mov)(\?|$)/i.test(input.mediaUrl) ? 'video' : 'image');

  const newTake = {
    id: `take_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    url: input.mediaUrl,
    mediaType,
    prompt: input.label ? `${input.label} — ${sceneDoc.visualPrompt}` : sceneDoc.visualPrompt,
    seed: sceneDoc.seed ?? 0,
    createdAt: new Date(),
  };

  sceneDoc.takes.unshift(newTake);
  sceneDoc.mediaUrl = input.mediaUrl;
  sceneDoc.mediaType = mediaType;
  sceneDoc.mediaProvider = 'vault_asset';
  sceneDoc.status = 'MEDIA_READY';
  await sceneDoc.save();

  const projectId = sceneDoc.projectId.toString();
  await syncTimelineClipMedia({
    projectId,
    sceneId,
    mediaUrl: input.mediaUrl,
    mediaType,
  });

  const dto = toSceneDTO(sceneDoc);
  emitSceneUpdated({
    projectId,
    sceneId: dto.id,
    status: dto.status,
  });
  return dto;
}

export async function attachAudioToScene(
  sceneId: string,
  file: Express.Multer.File | undefined,
  userId?: string,
): Promise<SceneDTO> {
  if (!file) {
    throw new BadRequestError('No audio file uploaded');
  }

  const extLower = path.extname(file.originalname || '').toLowerCase();
  const mime = (file.mimetype || '').toLowerCase();
  const safeExt =
    extLower === '.wav' || mime.includes('wav')
      ? 'wav'
      : extLower === '.m4a' || mime.includes('mp4')
        ? 'm4a'
        : extLower === '.ogg' || mime.includes('ogg')
          ? 'ogg'
          : 'mp3';

  const sceneDoc = await SceneModel.findById(sceneId);
  if (!sceneDoc) {
    throw new NotFoundError('Scene', sceneId);
  }
  await assertProjectOwnership(sceneDoc.projectId, userId);

  let durationMs = Math.max(2000, Math.round((sceneDoc.estimatedDurationSec ?? 4) * 1000));
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'openfild-custom-audio-'));
  try {
    const tempAudioPath = path.join(tempDir, `upload.${safeExt}`);
    await fs.writeFile(tempAudioPath, file.buffer);
    durationMs = await probeAudioDurationMs(tempAudioPath).catch(() => durationMs);
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true });
  }

  const projectId = sceneDoc.projectId.toString();
  const storageKey = `projects/${projectId}/audio/custom_${sceneDoc.orderIndex}_${Date.now()}.${safeExt}`;
  const audioUrl = await getStorageService().saveFile(file.buffer, storageKey);
  const wordTimestamps = buildProportionalWordTimestamps(
    sceneDoc.narrationText,
    durationMs,
  );

  sceneDoc.audioUrl = audioUrl;
  sceneDoc.durationMs = durationMs;
  sceneDoc.wordTimestamps = wordTimestamps;
  if (sceneDoc.status === 'PENDING') {
    sceneDoc.status = 'AUDIO_READY';
  }
  await sceneDoc.save();

  const dto = toSceneDTO(sceneDoc);
  emitSceneUpdated({
    projectId,
    sceneId: dto.id,
    status: dto.status,
  });
  return dto;
}

export async function crawlAndAttachVideoToScene(
  sceneId: string,
  input: CrawlVideoBody,
  userId?: string,
): Promise<SceneDTO> {
  const sceneDoc = await SceneModel.findById(sceneId);
  if (!sceneDoc) {
    throw new NotFoundError('Scene', sceneId);
  }
  const projectId = sceneDoc.projectId.toString();
  const project = await findOwnedProject(projectId, userId);

  let videoResult: { buffer: Buffer; mimeType: string };
  let providerLabel = 'opuscar_motion';

  if (input.mode === 'motion_mp4') {
    videoResult = await generateLocalMotionVideoClip({
      prompt: input.query?.trim() || sceneDoc.visualPrompt,
      aspectRatio: project.aspectRatio,
      seed: sceneDoc.seed ?? Date.now() % 1_000_000,
      stylePreset: project.stylePreset,
      durationSec: input.durationSec ?? 5,
    });
  } else if (input.videoUrl) {
    videoResult = await downloadAndNormalizeCrawledVideo(
      input.videoUrl,
      input.durationSec ?? 8,
    );
    providerLabel = 'web_crawler';
  } else {
    const query = input.query?.trim() || sceneDoc.visualPrompt;
    const candidates = await searchFreeStockVideos({
      query,
      aspectRatio: project.aspectRatio,
      limit: 6,
    });

    let downloaded: { buffer: Buffer; mimeType: string } | null = null;
    for (const candidate of candidates) {
      try {
        downloaded = await downloadAndNormalizeCrawledVideo(
          candidate.videoUrl,
          input.durationSec ?? 8,
        );
        providerLabel = `crawler_${candidate.source}`;
        break;
      } catch {
        // Try next crawled video candidate
      }
    }

    videoResult =
      downloaded ??
      (await generateLocalMotionVideoClip({
        prompt: query,
        aspectRatio: project.aspectRatio,
        seed: sceneDoc.seed ?? Date.now() % 1_000_000,
        stylePreset: project.stylePreset,
        durationSec: input.durationSec ?? 5,
      }));
  }

  const storageKey = `projects/${projectId}/visuals/video_${sceneDoc.orderIndex}_${Date.now()}.mp4`;
  const mediaUrl = await getStorageService().saveFile(videoResult.buffer, storageKey);

  const newTake = {
    id: `take_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    url: mediaUrl,
    mediaType: 'video' as const,
    prompt: input.query?.trim() || sceneDoc.visualPrompt,
    seed: sceneDoc.seed ?? 0,
    createdAt: new Date(),
  };

  sceneDoc.takes.unshift(newTake);
  sceneDoc.mediaUrl = mediaUrl;
  sceneDoc.mediaType = 'video';
  sceneDoc.mediaProvider = providerLabel;
  sceneDoc.status = 'MEDIA_READY';
  await sceneDoc.save();

  await syncTimelineClipMedia({
    projectId,
    sceneId,
    mediaUrl,
    mediaType: 'video',
  });

  const dto = toSceneDTO(sceneDoc);
  emitSceneTakeReady({
    projectId,
    sceneId: dto.id,
    take: {
      id: newTake.id,
      url: newTake.url,
      mediaType: newTake.mediaType,
      prompt: newTake.prompt,
      seed: newTake.seed,
      createdAt: newTake.createdAt.toISOString(),
    },
    timestamp: new Date().toISOString(),
  });
  emitSceneUpdated({
    projectId,
    sceneId: dto.id,
    status: dto.status,
  });

  return dto;
}
