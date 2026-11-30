import { Job as BullJob, Worker } from 'bullmq';
import {
  AutoPilotMacroId,
  AnimatedCounterWidgetProps,
  NewspaperHighlightWidgetProps,
  ProjectDTO,
  QUEUE_NAMES,
  SocialNewsPopupWidgetProps,
  TimelineAction,
  TimelineState,
  WidgetClip,
  WordTimestamp,
} from '@studio/shared-types';
import {
  DEFAULT_CAPTION_STYLE,
  VIDEO_FPS,
  getVibePreset,
  resolveProjectVibeConfig,
  snapUnlockedCutsToBeats,
} from '@studio/video-engine';
import { Types } from 'mongoose';
import { createRedisClient, getSharedRedisClient } from '../../config/redis';
import { NotFoundError } from '../../shared/middleware/error-handler';
import {
  emitAutoPilotFailed,
  emitAutoPilotProgress,
  emitAutoPilotReadyForPublish,
  emitProjectUpdated,
} from '../../shared/realtime/emitter';
import { buildProjectOwnershipQuery, findOwnedProject } from '../auth/ownership';
import { IProject, ProjectModel, toProjectDTO } from '../projects/project.model';
import { StartAutoPilotBody } from '../projects/project.schema';
import {
  triggerProjectAudioGeneration,
  triggerProjectRender,
  triggerProjectVisualsGeneration,
  triggerScriptAnalysis,
} from '../projects/project.service';
import { publishProject } from '../publish/publish.service';
import { IScene, SceneModel } from '../scenes/scene.model';
import { buildDeterministicMacroPlan } from '../timeline/agentMacros';
import { saveProjectTimeline } from '../timeline/timeline.service';
import {
  OrchestratorEventJobData,
  getBatchCoordinatorQueue,
  getOrchestratorQueue,
} from './queues';
import { renderProjectThumbnail } from './thumbnail.worker';

export async function enqueueOrchestratorEvent(
  data: OrchestratorEventJobData,
): Promise<void> {
  await getOrchestratorQueue().add(`orchestrator-${data.event.toLowerCase()}`, data);
}

function recalculateServerTimelineLayout(timeline: TimelineState): TimelineState {
  const fps = timeline.fps || VIDEO_FPS;
  const audioByScene = new Map(timeline.audioTrack.map((a) => [a.sceneId, a]));
  const captionByScene = new Map(
    timeline.captionTrack.segments.map((c) => [c.sceneId, c]),
  );

  let cursor = 0;
  const visualTrack = timeline.visualTrack.map((v, idx) => {
    const durationInFrames = Math.max(fps, Math.round(v.durationInFrames));
    const item = {
      ...v,
      orderIndex: idx + 1,
      startFrame: cursor,
      durationInFrames,
    };
    cursor += durationInFrames;
    return item;
  });

  const audioTrack = visualTrack.map((v) => {
    const existing = audioByScene.get(v.sceneId);
    return {
      id: existing?.id ?? `audio_${v.sceneId}`,
      sceneId: v.sceneId,
      startFrame: v.startFrame,
      durationInFrames: v.durationInFrames,
      audioUrl: existing?.audioUrl ?? null,
      volume: existing?.volume ?? 1,
      narrationText: existing?.narrationText,
    };
  });

  const segments = visualTrack.map((v) => {
    const existing = captionByScene.get(v.sceneId);
    return {
      id: existing?.id ?? `cap_${v.sceneId}`,
      sceneId: v.sceneId,
      startFrame: v.startFrame,
      durationInFrames: v.durationInFrames,
      wordTimestamps: existing?.wordTimestamps ?? [],
      text: existing?.text ?? '',
      ...(existing?.captionTemplate !== undefined
        ? { captionTemplate: existing.captionTemplate }
        : {}),
      ...(existing?.isLocked !== undefined ? { isLocked: existing.isLocked } : {}),
      ...(existing?.manuallyEditedFields !== undefined
        ? { manuallyEditedFields: existing.manuallyEditedFields }
        : {}),
    };
  });

  return {
    ...timeline,
    visualTrack,
    audioTrack,
    captionTrack: {
      ...timeline.captionTrack,
      segments,
    },
    widgetTrack: timeline.widgetTrack ?? [],
    totalDurationInFrames: Math.max(cursor, fps),
  };
}

export function buildServerTimelineFromScenes(
  project: IProject,
  scenes: IScene[],
): TimelineState {
  const fps = project.timeline?.fps || VIDEO_FPS;

  const visualTrack = scenes.map((scene, idx) => {
    const ms =
      scene.durationMs ??
      (scene.estimatedDurationSec ? scene.estimatedDurationSec * 1000 : 4000);
    const durationInFrames = Math.max(fps, Math.ceil((ms / 1000) * fps));

    return {
      id: `vis_${scene._id.toString()}`,
      sceneId: scene._id.toString(),
      orderIndex: idx + 1,
      startFrame: 0,
      durationInFrames,
      mediaUrl: scene.mediaUrl,
      mediaType: scene.mediaType ?? 'image',
      cameraMotion: scene.cameraMotion ?? 'static',
      transition: 'crossfade' as const,
      visualPrompt: scene.visualPrompt,
    };
  });

  const audioTrack = scenes.map((scene, idx) => ({
    id: `audio_${scene._id.toString()}`,
    sceneId: scene._id.toString(),
    startFrame: 0,
    durationInFrames: visualTrack[idx]!.durationInFrames,
    audioUrl: scene.audioUrl,
    volume: 1,
    narrationText: scene.narrationText,
  }));

  const segments = scenes.map((scene, idx) => ({
    id: `cap_${scene._id.toString()}`,
    sceneId: scene._id.toString(),
    startFrame: 0,
    durationInFrames: visualTrack[idx]!.durationInFrames,
    wordTimestamps: Array.isArray(scene.wordTimestamps)
      ? (scene.wordTimestamps as WordTimestamp[])
      : [],
    text: scene.narrationText,
  }));

  return recalculateServerTimelineLayout({
    fps,
    aspectRatio: project.aspectRatio,
    totalDurationInFrames: fps,
    visualTrack,
    audioTrack,
    captionTrack: {
      segments,
      style: project.timeline?.captionTrack?.style ?? DEFAULT_CAPTION_STYLE,
    },
    widgetTrack: project.timeline?.widgetTrack ?? [],
    sfxTrack: project.timeline?.sfxTrack ?? [],
    bgmTrack: project.timeline?.bgmTrack ?? {
      url: project.bgmUrl,
      volume: project.bgmVolume ?? 0.15,
      fadeOutFrames: fps,
    },
    trackControls: project.timeline?.trackControls ?? {
      captions: { muted: false, locked: false },
      visuals: { muted: false, locked: false },
      voiceover: { muted: false, locked: false },
      sfx: { muted: false, locked: false },
      bgm: { muted: false, locked: false },
      widgets: { muted: false, locked: false },
    },
    visualEffects: project.timeline?.visualEffects ?? {
      filmGrain: false,
      vignette: false,
    },
  });
}

export function applyTimelineActionsServer(
  timeline: TimelineState,
  actions: TimelineAction[],
): TimelineState {
  let next: TimelineState = JSON.parse(JSON.stringify(timeline)) as TimelineState;
  const fps = next.fps || VIDEO_FPS;

  for (const act of actions) {
    switch (act.type) {
      case 'UPDATE_SCENE_MOTION': {
        next.visualTrack = next.visualTrack.map((v) =>
          v.sceneId === act.sceneId && !v.isLocked
            ? { ...v, cameraMotion: act.cameraMotion }
            : v,
        );
        break;
      }
      case 'TRIM_SCENE': {
        const frames = Math.max(fps, Math.round((act.durationMs / 1000) * fps));
        next.visualTrack = next.visualTrack.map((v) =>
          v.sceneId === act.sceneId && !v.isLocked
            ? { ...v, durationInFrames: frames }
            : v,
        );
        next = recalculateServerTimelineLayout(next);
        break;
      }
      case 'ADD_SFX': {
        next = recalculateServerTimelineLayout(next);
        const clip = next.visualTrack.find((v) => v.sceneId === act.sceneId);
        const offsetFrames = Math.round(((act.offsetMs ?? 0) / 1000) * fps);
        next.sfxTrack.push({
          id: `sfx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          sceneId: act.sceneId,
          frame: Math.max(0, (clip?.startFrame ?? 0) + offsetFrames),
          sfxType: act.sfxType,
          volume: 0.7,
        });
        break;
      }
      case 'UPDATE_CAPTION_STYLE': {
        next.captionTrack.style = {
          ...next.captionTrack.style,
          ...(act.highlightColor !== undefined
            ? { highlightColor: act.highlightColor }
            : {}),
          ...(act.wordsPerChunk !== undefined
            ? { wordsPerChunk: act.wordsPerChunk }
            : {}),
          ...(act.position !== undefined ? { position: act.position } : {}),
          ...(act.font !== undefined ? { font: act.font } : {}),
        };
        break;
      }
      case 'UPDATE_BGM': {
        next.bgmTrack = {
          ...next.bgmTrack,
          ...(act.volume !== undefined ? { volume: act.volume } : {}),
          ...(act.bgmUrl !== undefined ? { url: act.bgmUrl } : {}),
        };
        break;
      }
      case 'UPDATE_VISUAL_EFFECTS': {
        const cur = next.visualEffects ?? { filmGrain: false, vignette: false };
        next.visualEffects = {
          filmGrain: act.filmGrain ?? cur.filmGrain,
          vignette: act.vignette ?? cur.vignette,
        };
        break;
      }
      case 'SET_CAPTION_TEMPLATE': {
        if (act.sceneId) {
          next.captionTrack.segments = next.captionTrack.segments.map((seg) =>
            seg.sceneId === act.sceneId && !seg.isLocked
              ? { ...seg, captionTemplate: act.templateId }
              : seg,
          );
        } else {
          next.captionTrack.style = {
            ...next.captionTrack.style,
            captionTemplate: act.templateId,
          };
        }
        break;
      }
      case 'SET_CLIP_KEYFRAMES': {
        next.visualTrack = next.visualTrack.map((v) =>
          v.sceneId === act.sceneId && !v.isLocked
            ? { ...v, keyframes: act.keyframes }
            : v,
        );
        break;
      }
      case 'SET_SPLIT_LAYOUT': {
        next.visualTrack = next.visualTrack.map((v) =>
          v.sceneId === act.sceneId && !v.isLocked
            ? {
                ...v,
                layoutMode: act.layoutMode,
                ...(act.secondaryMediaUrl !== undefined
                  ? { secondaryMediaUrl: act.secondaryMediaUrl }
                  : {}),
                ...(act.splitLabels !== undefined
                  ? { splitLabels: act.splitLabels }
                  : {}),
              }
            : v,
        );
        break;
      }
      case 'ADD_WIDGET': {
        const sceneClip = act.sceneId
          ? next.visualTrack.find((v) => v.sceneId === act.sceneId)
          : undefined;
        const startFrame = Math.max(0, act.startFrame ?? sceneClip?.startFrame ?? 0);
        const widgetId = `w_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const position = act.position ?? (act.widgetType === 'SOCIAL_NEWS_POPUP' ? 'top' : 'center');
        const list = next.widgetTrack ?? [];
        if (act.widgetType === 'ANIMATED_COUNTER') {
          list.push({
            id: widgetId,
            type: 'ANIMATED_COUNTER',
            startFrame,
            durationInFrames: act.durationInFrames,
            position,
            sceneId: act.sceneId,
            props: act.props as AnimatedCounterWidgetProps,
          } satisfies WidgetClip);
        } else if (act.widgetType === 'NEWSPAPER_HIGHLIGHT') {
          list.push({
            id: widgetId,
            type: 'NEWSPAPER_HIGHLIGHT',
            startFrame,
            durationInFrames: act.durationInFrames,
            position,
            sceneId: act.sceneId,
            props: act.props as NewspaperHighlightWidgetProps,
          } satisfies WidgetClip);
        } else {
          list.push({
            id: widgetId,
            type: 'SOCIAL_NEWS_POPUP',
            startFrame,
            durationInFrames: act.durationInFrames,
            position,
            sceneId: act.sceneId,
            props: act.props as SocialNewsPopupWidgetProps,
          } satisfies WidgetClip);
        }
        next.widgetTrack = list;
        break;
      }
      case 'APPLY_VIBE': {
        const preset = getVibePreset(act.vibeId);
        next.projectVibe = resolveProjectVibeConfig(act.vibeId);
        next.visualEffects = {
          filmGrain: preset.overlay === 'film_grain',
          vignette: preset.vignetteIntensity > 0,
        };
        next.captionTrack.style = {
          ...next.captionTrack.style,
          captionTemplate: preset.captionTemplate,
          font: preset.captionFont,
          highlightColor: preset.highlightColor,
          primaryColor: preset.primaryTextColor,
        };
        next.bgmTrack = {
          ...next.bgmTrack,
          url: preset.bgmUrl,
          volume: preset.bgmVolume,
        };
        next.visualTrack = next.visualTrack.map((v) =>
          v.isLocked
            ? v
            : {
                ...v,
                cameraMotion: preset.cameraMotion,
                transition: preset.transition,
              },
        );
        if (preset.sfxPattern && preset.sfxPattern.length > 0) {
          next.visualTrack.forEach((v, idx) => {
            if (v.isLocked || idx === 0) return;
            const sfxType = preset.sfxPattern![(idx - 1) % preset.sfxPattern!.length]!;
            next.sfxTrack.push({
              id: `sfx_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
              sceneId: v.sceneId,
              frame: Math.max(0, v.startFrame - 4),
              sfxType,
              volume: 0.65,
            });
          });
        }
        break;
      }
      case 'APPLY_PALETTE': {
        next.paletteLock = {
          primaryAccent: act.primaryAccent,
          darkTone: act.darkTone,
          lightTone: act.lightTone,
          sourceLabel: act.sourceLabel,
        };
        next.captionTrack.style = {
          ...next.captionTrack.style,
          highlightColor: act.primaryAccent,
          primaryColor: act.lightTone,
        };
        next.projectVibe = {
          cssFilter: next.projectVibe?.cssFilter ?? '',
          vignetteIntensity: Math.max(next.projectVibe?.vignetteIntensity ?? 0.35, 0.35),
          overlay: next.projectVibe?.overlay ?? 'none',
          vibeId: next.projectVibe?.vibeId ?? null,
          vignetteColor: act.darkTone,
          accentColor: act.primaryAccent,
          primaryTextColor: act.lightTone,
        };
        next.widgetTrack = (next.widgetTrack ?? []).map((w) => {
          if (w.isLocked) return w;
          if (w.type === 'NEWSPAPER_HIGHLIGHT') {
            return {
              ...w,
              props: { ...w.props, highlightColor: act.primaryAccent },
            };
          }
          return {
            ...w,
            props: { ...w.props, accentColor: act.primaryAccent },
          };
        });
        break;
      }
      case 'SYNC_CUTS_TO_BEATS': {
        const beats = act.beatFrames ?? next.bgmTrack.beatFrames ?? [];
        const synced = snapUnlockedCutsToBeats(
          next,
          beats,
          act.toleranceFrames ?? 12,
        );
        next = synced.timeline;
        break;
      }
      case 'SET_SCENE_TRANSITION': {
        next.visualTrack = next.visualTrack.map((v) =>
          v.sceneId === act.sceneId && !v.isLocked
            ? { ...v, transition: act.transitionType }
            : v,
        );
        break;
      }
      case 'ADD_FOREGROUND_CUTOUT': {
        next.visualTrack = next.visualTrack.map((v) =>
          v.sceneId === act.sceneId && !v.isLocked
            ? {
                ...v,
                foregroundCutout: {
                  imageUrl: act.imageUrl,
                  depthSpeed: act.depthSpeed ?? 1.45,
                  position: act.position ?? 'center',
                  scale: act.scale ?? 0.85,
                },
              }
            : v,
        );
        break;
      }
      default:
        break;
    }
  }

  return recalculateServerTimelineLayout(next);
}

async function advanceFromCurrentProjectState(project: IProject): Promise<void> {
  const projectId = project._id.toString();
  const scenes = await SceneModel.find({
    projectId: new Types.ObjectId(projectId),
  }).sort({ orderIndex: 1 });

  // Stage 1: No scenes yet -> run Script Analysis
  if (scenes.length === 0) {
    await ProjectModel.findByIdAndUpdate(projectId, {
      $set: { 'autoPilot.currentStage': 'SCRIPT_ANALYSIS' },
    });
    emitAutoPilotProgress({
      projectId,
      state: 'RUNNING',
      stage: 'SCRIPT_ANALYSIS',
      progress: 10,
      message: 'Auto-Pilot: Analyzing script into storyboard scenes...',
      timestamp: new Date().toISOString(),
    });
    await triggerScriptAnalysis(projectId);
    return;
  }

  // Stage 2: Check missing audio or visuals
  const missingAudio = scenes.some((s) => !s.audioUrl);
  const missingVisuals = scenes.some((s) => !s.mediaUrl);

  if (missingAudio || missingVisuals) {
    await ProjectModel.findByIdAndUpdate(projectId, {
      $set: { 'autoPilot.currentStage': 'ASSET_GENERATION' },
    });
    emitAutoPilotProgress({
      projectId,
      state: 'RUNNING',
      stage: 'ASSET_GENERATION',
      progress: 35,
      message: 'Auto-Pilot: Generating voiceovers & visuals in parallel...',
      timestamp: new Date().toISOString(),
    });

    const parallelOps: Array<Promise<unknown>> = [];
    if (missingAudio) {
      parallelOps.push(triggerProjectAudioGeneration(projectId, { onlyMissing: true }));
    }
    if (missingVisuals) {
      parallelOps.push(triggerProjectVisualsGeneration(projectId, { onlyMissing: true }));
    }
    await Promise.all(parallelOps);
    return;
  }

  // Stage 3: All assets ready, not yet rendered -> apply macro + enqueue render
  if (project.status !== 'DONE' && project.status !== 'RENDERING') {
    await executeStage3MacroAndRender(projectId);
    return;
  }

  // Stage 4: Already DONE -> finalize or auto-publish
  if (project.status === 'DONE' && project.finalVideoUrl) {
    await executeStage4PostRender(projectId);
  }
}

async function executeStage3MacroAndRender(projectId: string): Promise<void> {
  const redis = getSharedRedisClient();
  const lockKey = `lock:orchestrator:${projectId}:assets`;
  const acquired = await redis.set(lockKey, '1', 'EX', 30, 'NX');
  if (acquired !== 'OK') {
    return;
  }

  const project = await ProjectModel.findById(projectId);
  if (!project || !project.autoPilot?.enabled || project.autoPilot.state !== 'RUNNING') {
    return;
  }
  if (project.status === 'RENDERING' || project.status === 'DONE') {
    return;
  }

  const scenes = await SceneModel.find({
    projectId: new Types.ObjectId(projectId),
  }).sort({ orderIndex: 1 });
  if (scenes.length === 0 || scenes.some((s) => !s.audioUrl || !s.mediaUrl)) {
    return;
  }

  let timeline = buildServerTimelineFromScenes(project, scenes);
  const macroId = project.autoPilot.macroId as AutoPilotMacroId | null;

  if (macroId) {
    const plan = buildDeterministicMacroPlan(macroId, timeline);
    if (plan) {
      timeline = applyTimelineActionsServer(timeline, plan.actions);
    }
  }

  await saveProjectTimeline(projectId, timeline);

  await ProjectModel.findByIdAndUpdate(projectId, {
    $set: { 'autoPilot.currentStage': 'RENDERING' },
  });

  emitAutoPilotProgress({
    projectId,
    state: 'RUNNING',
    stage: 'RENDERING',
    progress: 70,
    message: macroId
      ? `Auto-Pilot: Applied ${macroId} macro & queued 1080p render`
      : 'Auto-Pilot: Queued 1080p MP4 render',
    timestamp: new Date().toISOString(),
  });

  await triggerProjectRender(projectId);
}

async function notifyBatchIfLinked(
  project: IProject,
  projectId: string,
): Promise<void> {
  if (!project.batchId) return;
  await getBatchCoordinatorQueue().add('batch-project-finished', {
    batchId: project.batchId.toString(),
    action: 'PROJECT_FINISHED',
    completedProjectId: projectId,
  });
}

async function executeStage4PostRender(projectId: string): Promise<void> {
  let project = await ProjectModel.findById(projectId);
  if (!project || !project.autoPilot?.enabled || project.autoPilot.state !== 'RUNNING') {
    return;
  }

  if (!project.thumbnailUrl) {
    try {
      await renderProjectThumbnail({ projectId });
      const refreshed = await ProjectModel.findById(projectId);
      if (refreshed) {
        project = refreshed;
      }
    } catch (thumbErr) {
      console.warn(
        `[Orchestrator] Auto-thumbnail generation skipped for '${projectId}':`,
        thumbErr instanceof Error ? thumbErr.message : String(thumbErr),
      );
    }
  }

  const { stopBeforePublish, targetPlatforms, scheduledAt } = project.autoPilot;

  if (stopBeforePublish || targetPlatforms.length === 0) {
    project.autoPilot.state = 'COMPLETED';
    project.autoPilot.currentStage = 'READY_FOR_PUBLISH';
    await project.save();

    emitProjectUpdated({
      projectId,
      status: project.status,
      finalVideoUrl: project.finalVideoUrl,
    });

    emitAutoPilotProgress({
      projectId,
      state: 'COMPLETED',
      stage: 'READY_FOR_PUBLISH',
      progress: 100,
      message: 'Auto-Pilot complete! MP4 is ready for your 1-click publish review.',
      timestamp: new Date().toISOString(),
    });

    emitAutoPilotReadyForPublish({
      projectId,
      finalVideoUrl: project.finalVideoUrl,
      timestamp: new Date().toISOString(),
    });
    await notifyBatchIfLinked(project, projectId);
    return;
  }

  project.autoPilot.currentStage = 'AUTO_PUBLISHING';
  await project.save();

  emitAutoPilotProgress({
    projectId,
    state: 'RUNNING',
    stage: 'AUTO_PUBLISHING',
    progress: 92,
    message: `Auto-Pilot: Publishing to ${targetPlatforms.join(', ')}...`,
    timestamp: new Date().toISOString(),
  });

  await publishProject(projectId, {
    platforms: targetPlatforms,
    captionTitle: project.suggestedMetadata?.title ?? project.title,
    description: project.suggestedMetadata?.description ?? project.rawScript.slice(0, 220),
    hashtags: project.suggestedMetadata?.hashtags ?? ['#shorts', '#ai'],
    privacyStatus: 'public',
    scheduledAt: scheduledAt ? scheduledAt.toISOString() : null,
  });

  await ProjectModel.findByIdAndUpdate(projectId, {
    $set: {
      'autoPilot.state': 'COMPLETED',
      'autoPilot.currentStage': 'PUBLISHED',
    },
  });

  emitAutoPilotProgress({
    projectId,
    state: 'COMPLETED',
    stage: 'PUBLISHED',
    progress: 100,
    message: 'Auto-Pilot complete & queued for social publishing!',
    timestamp: new Date().toISOString(),
  });
  await notifyBatchIfLinked(project, projectId);
}

export async function startAutoPilot(
  projectId: string,
  input: StartAutoPilotBody,
  userId?: string,
): Promise<ProjectDTO> {
  const project = await findOwnedProject(projectId, userId);

  project.autoPilot = {
    enabled: true,
    stopBeforePublish: input.stopBeforePublish ?? true,
    macroId: input.macroId ?? 'VIRAL_SHORTS',
    targetPlatforms: input.targetPlatforms ?? [],
    scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null,
    state: 'RUNNING',
    currentStage: 'INITIALIZING',
    failedStage: null,
    failedSceneId: null,
    errorMessage: null,
  };
  await project.save();

  const dto = toProjectDTO(project);
  emitProjectUpdated({
    projectId,
    status: dto.status,
    finalVideoUrl: dto.finalVideoUrl,
  });

  await advanceFromCurrentProjectState(project);
  const refreshed = await ProjectModel.findById(projectId);
  return toProjectDTO(refreshed ?? project);
}

export async function pauseAutoPilot(
  projectId: string,
  userId?: string,
): Promise<ProjectDTO> {
  const project = await ProjectModel.findOneAndUpdate(
    buildProjectOwnershipQuery(projectId, userId),
    {
      $set: {
        'autoPilot.state': 'PAUSED',
      },
    },
    { new: true },
  );
  if (!project) {
    throw new NotFoundError('Project', projectId);
  }

  const dto = toProjectDTO(project);
  emitProjectUpdated({
    projectId,
    status: dto.status,
    finalVideoUrl: dto.finalVideoUrl,
  });

  emitAutoPilotProgress({
    projectId,
    state: 'PAUSED',
    stage: project.autoPilot?.currentStage ?? 'PAUSED',
    progress: 0,
    message: 'Auto-Pilot paused. Active tasks will finish without advancing further.',
    timestamp: new Date().toISOString(),
  });

  return dto;
}

export async function resumeAutoPilot(
  projectId: string,
  userId?: string,
): Promise<ProjectDTO> {
  const project = await ProjectModel.findOneAndUpdate(
    buildProjectOwnershipQuery(projectId, userId),
    {
      $set: {
        'autoPilot.enabled': true,
        'autoPilot.state': 'RUNNING',
        'autoPilot.failedStage': null,
        'autoPilot.failedSceneId': null,
        'autoPilot.errorMessage': null,
      },
    },
    { new: true },
  );
  if (!project) {
    throw new NotFoundError('Project', projectId);
  }

  await advanceFromCurrentProjectState(project);
  const refreshed = await ProjectModel.findById(projectId);
  return toProjectDTO(refreshed ?? project);
}

export function createOrchestratorWorker(): Worker<OrchestratorEventJobData> {
  return new Worker<OrchestratorEventJobData>(
    QUEUE_NAMES.ORCHESTRATOR,
    async (bullJob: BullJob<OrchestratorEventJobData>) => {
      const { projectId, event, stage, sceneId, errorMessage } = bullJob.data;
      const project = await ProjectModel.findById(projectId);
      if (!project || !project.autoPilot?.enabled) {
        return;
      }

      if (event === 'STAGE_FAILED') {
        project.autoPilot.state = 'FAILED';
        project.autoPilot.failedStage = stage ?? project.autoPilot.currentStage ?? 'PIPELINE';
        project.autoPilot.failedSceneId = sceneId ?? null;
        project.autoPilot.errorMessage = errorMessage ?? 'Stage failed';
        await project.save();

        emitProjectUpdated({
          projectId,
          status: project.status,
          finalVideoUrl: project.finalVideoUrl,
        });

        emitAutoPilotFailed({
          projectId,
          failedStage: project.autoPilot.failedStage,
          failedSceneId: project.autoPilot.failedSceneId,
          errorMessage: project.autoPilot.errorMessage,
          timestamp: new Date().toISOString(),
        });
        await notifyBatchIfLinked(project, projectId);
        return;
      }

      if (project.autoPilot.state !== 'RUNNING') {
        return;
      }

      if (event === 'SCRIPT_COMPLETED') {
        await advanceFromCurrentProjectState(project);
        return;
      }

      if (event === 'ASSET_COMPLETED') {
        await executeStage3MacroAndRender(projectId);
        return;
      }

      if (event === 'RENDER_COMPLETED') {
        await executeStage4PostRender(projectId);
      }
    },
    {
      connection: createRedisClient('worker:orchestrator'),
      concurrency: 4,
    },
  );
}
