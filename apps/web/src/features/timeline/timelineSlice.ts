import { PayloadAction, createSlice } from '@reduxjs/toolkit';
import {
  AnimatedCounterWidgetProps,
  BgmTrackConfig,
  CameraMotion,
  CaptionStyleConfig,
  CaptionTemplateId,
  ClipKeyframe,
  ClipTransition,
  ExtendedTimelineTrackKey,
  ExtractedPalette,
  ForegroundCutoutConfig,
  LayoutMode,
  MediaType,
  NewspaperHighlightWidgetProps,
  ProjectDTO,
  ProjectVibeConfig,
  SceneDTO,
  SfxClip,
  SfxType,
  SocialNewsPopupWidgetProps,
  TimelineAction,
  TimelineState,
  VibeId,
  VisualClip,
  VisualEffectsConfig,
  WidgetClip,
  WidgetPosition,
  WordTimestamp,
} from '@studio/shared-types';
import {
  DEFAULT_CAPTION_STYLE,
  VIDEO_FPS,
  getVibePreset,
  resolveProjectVibeConfig,
  snapUnlockedCutsToBeats,
} from '@studio/video-engine/browser';

export type TimelineActionInversePatch =
  | { kind: 'VISUAL_MOTION'; sceneId: string; prevMotion: CameraMotion }
  | { kind: 'VISUAL_DURATION'; sceneId: string; prevDurationInFrames: number }
  | { kind: 'VISUAL_ORDER'; prevOrderedSceneIds: string[] }
  | { kind: 'REMOVE_ADDED_SFX'; sfxId: string }
  | { kind: 'CAPTION_STYLE'; prevStyle: CaptionStyleConfig }
  | { kind: 'BGM_TRACK'; prevBgmTrack: BgmTrackConfig }
  | { kind: 'VISUAL_PROMPT'; sceneId: string; prevVisualPrompt?: string }
  | { kind: 'VISUAL_EFFECTS'; prevVisualEffects?: VisualEffectsConfig }
  | {
      kind: 'CAPTION_TEMPLATE';
      sceneId?: string;
      prevTemplate?: CaptionTemplateId | null;
    }
  | { kind: 'CLIP_KEYFRAMES'; sceneId: string; prevKeyframes?: ClipKeyframe[] }
  | { kind: 'REMOVE_ADDED_WIDGET'; widgetId: string }
  | {
      kind: 'VISUAL_LAYOUT';
      sceneId: string;
      prevLayoutMode?: LayoutMode;
      prevSecondaryMediaUrl?: string | null;
      prevSplitLabels?: [string, string];
    }
  | {
      kind: 'VIBE_AND_PALETTE_SNAPSHOT';
      prevProjectVibe?: ProjectVibeConfig;
      prevPaletteLock?: ExtractedPalette | null;
      prevVisualEffects?: VisualEffectsConfig;
      prevCaptionStyle: CaptionStyleConfig;
      prevBgmTrack: BgmTrackConfig;
      prevVisualTrack: VisualClip[];
      prevWidgetTrack?: WidgetClip[];
      prevSfxTrack: SfxClip[];
    }
  | {
      kind: 'SCENE_TRANSITION';
      sceneId: string;
      prevTransition: ClipTransition;
    }
  | {
      kind: 'SCENE_CUTOUT';
      sceneId: string;
      prevCutout?: ForegroundCutoutConfig | null;
    }
  | {
      kind: 'BEAT_SYNC_DURATIONS';
      prevDurations: Array<{ sceneId: string; durationInFrames: number }>;
    };

export interface AgentActionRecord {
  id: string;
  action: TimelineAction;
  skippedLocked?: boolean;
  reverted?: boolean;
  inversePatch?: TimelineActionInversePatch;
}

export interface AgentBatchRecord {
  id: string;
  summary: string;
  actions: TimelineAction[];
  actionRecords: AgentActionRecord[];
  timestamp: string;
}

export type TimelineSaveStatus = 'idle' | 'saving' | 'saved' | 'error';

interface TimelineEditorReduxState {
  projectId: string | null;
  past: TimelineState[];
  present: TimelineState | null;
  future: TimelineState[];
  currentFrame: number;
  isPlaying: boolean;
  zoomLevel: number; // pixels per second (default 72)
  selectedClipId: string | null;
  selectedWidgetId: string | null;
  selectedKeyframeOffset: number | null;
  highlightedClipIds: string[];
  mutationVersion: number;
  saveStatus: TimelineSaveStatus;
  saveErrorMessage: string | null;
  lastAgentBatch: AgentBatchRecord | null;
  agentFeed: AgentBatchRecord[];
}

const DEFAULT_TRACK_CONTROLS: TimelineState['trackControls'] = {
  captions: { muted: false, locked: false },
  visuals: { muted: false, locked: false },
  voiceover: { muted: false, locked: false },
  sfx: { muted: false, locked: false },
  bgm: { muted: false, locked: false },
};

function cloneTimeline(state: TimelineState): TimelineState {
  return JSON.parse(JSON.stringify(state)) as TimelineState;
}

function appendEditedFields(
  existing: string[] | undefined,
  fields: string[],
): string[] {
  return Array.from(new Set([...(existing ?? []), ...fields]));
}

function isExplicitLockOverride(
  instructionText: string | undefined,
  sceneNumber: number,
  sceneId: string,
): boolean {
  if (!instructionText) return false;
  const lower = instructionText.toLowerCase();
  const hasOverridePhrase =
    /(even if locked|override|force|unlock|ignore lock)/i.test(lower);
  if (!hasOverridePhrase) return false;
  return (
    new RegExp(`\\bscene\\s*#?${sceneNumber}\\b`, 'i').test(lower) ||
    lower.includes(sceneId.toLowerCase())
  );
}

export function recalculateTrackLayout(state: TimelineState): TimelineState {
  const fps = state.fps || VIDEO_FPS;
  const audioByScene = new Map(state.audioTrack.map((a) => [a.sceneId, a]));
  const captionByScene = new Map(state.captionTrack.segments.map((c) => [c.sceneId, c]));

  let cursorFrame = 0;
  const nextVisual = state.visualTrack.map((vClip, idx) => {
    const durationInFrames = Math.max(fps, Math.round(vClip.durationInFrames));
    const clip = {
      ...vClip,
      orderIndex: idx + 1,
      startFrame: cursorFrame,
      durationInFrames,
    };
    cursorFrame += durationInFrames;
    return clip;
  });

  const nextAudio = nextVisual.map((vClip) => {
    const existing = audioByScene.get(vClip.sceneId);
    return {
      id: existing?.id ?? `audio_${vClip.sceneId}`,
      sceneId: vClip.sceneId,
      startFrame: vClip.startFrame,
      durationInFrames: vClip.durationInFrames,
      audioUrl: existing?.audioUrl ?? null,
      volume: existing?.volume ?? 1,
      narrationText: existing?.narrationText,
    };
  });

  const nextSegments = nextVisual.map((vClip) => {
    const existing = captionByScene.get(vClip.sceneId);
    return {
      id: existing?.id ?? `cap_${vClip.sceneId}`,
      sceneId: vClip.sceneId,
      startFrame: vClip.startFrame,
      durationInFrames: vClip.durationInFrames,
      wordTimestamps: existing?.wordTimestamps ?? [],
      text: existing?.text ?? '',
      captionTemplate: existing?.captionTemplate,
      isLocked: existing?.isLocked,
      manuallyEditedFields: existing?.manuallyEditedFields,
    };
  });

  return {
    ...state,
    visualTrack: nextVisual,
    audioTrack: nextAudio,
    captionTrack: {
      ...state.captionTrack,
      segments: nextSegments,
    },
    totalDurationInFrames: Math.max(cursorFrame, fps),
  };
}

export function buildTimelineFromProject(
  project: ProjectDTO,
  scenes: SceneDTO[],
): TimelineState {
  const fps = project.timeline?.fps || VIDEO_FPS;
  const sceneById = new Map(scenes.map((s) => [s.id, s]));

  const savedOrderIds = project.timeline?.visualTrack?.map((v) => v.sceneId) ?? [];
  const orderedScenes: SceneDTO[] = [];
  const seenIds = new Set<string>();

  for (const id of savedOrderIds) {
    const match = sceneById.get(id);
    if (match && !seenIds.has(id)) {
      orderedScenes.push(match);
      seenIds.add(id);
    }
  }
  for (const scene of scenes) {
    if (!seenIds.has(scene.id)) {
      orderedScenes.push(scene);
      seenIds.add(scene.id);
    }
  }

  const savedVisualByScene = new Map(
    (project.timeline?.visualTrack ?? []).map((v) => [v.sceneId, v]),
  );
  const savedAudioByScene = new Map(
    (project.timeline?.audioTrack ?? []).map((a) => [a.sceneId, a]),
  );
  const savedCaptionByScene = new Map(
    (project.timeline?.captionTrack?.segments ?? []).map((c) => [c.sceneId, c]),
  );

  const visualTrack = orderedScenes.map((scene, idx) => {
    const savedV = savedVisualByScene.get(scene.id);
    const ms =
      scene.durationMs ??
      (scene.estimatedDurationSec ? scene.estimatedDurationSec * 1000 : 4000);
    const computedFrames = Math.max(fps, Math.ceil((ms / 1000) * fps));

    return {
      id: savedV?.id ?? `vis_${scene.id}`,
      sceneId: scene.id,
      orderIndex: idx + 1,
      startFrame: 0,
      durationInFrames: savedV?.durationInFrames ?? computedFrames,
      mediaUrl: scene.mediaUrl,
      mediaType: scene.mediaType ?? savedV?.mediaType ?? 'image',
      layoutMode: savedV?.layoutMode ?? 'full',
      secondaryMediaUrl: savedV?.secondaryMediaUrl ?? null,
      splitLabels: savedV?.splitLabels,
      foregroundCutout: savedV?.foregroundCutout ?? null,
      cameraMotion: savedV?.cameraMotion ?? scene.cameraMotion ?? 'static',
      transition: savedV?.transition ?? ('crossfade' as ClipTransition),
      visualPrompt: scene.visualPrompt,
      keyframes: savedV?.keyframes,
      isLocked: savedV?.isLocked,
      manuallyEditedFields: savedV?.manuallyEditedFields,
    };
  });

  const audioTrack = orderedScenes.map((scene, idx) => {
    const savedA = savedAudioByScene.get(scene.id);
    return {
      id: savedA?.id ?? `audio_${scene.id}`,
      sceneId: scene.id,
      startFrame: 0,
      durationInFrames: visualTrack[idx]!.durationInFrames,
      audioUrl: scene.audioUrl,
      volume: savedA?.volume ?? 1,
      narrationText: scene.narrationText,
    };
  });

  const segments = orderedScenes.map((scene, idx) => {
    const savedC = savedCaptionByScene.get(scene.id);
    return {
      id: savedC?.id ?? `cap_${scene.id}`,
      sceneId: scene.id,
      startFrame: 0,
      durationInFrames: visualTrack[idx]!.durationInFrames,
      wordTimestamps: Array.isArray(scene.wordTimestamps)
        ? (scene.wordTimestamps as WordTimestamp[])
        : [],
      text: scene.narrationText,
      captionTemplate: savedC?.captionTemplate,
      isLocked: savedC?.isLocked,
      manuallyEditedFields: savedC?.manuallyEditedFields,
    };
  });

  const raw: TimelineState = {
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
    trackControls: {
      ...DEFAULT_TRACK_CONTROLS,
      ...(project.timeline?.trackControls ?? {}),
      widgets: project.timeline?.trackControls?.widgets ?? {
        muted: false,
        locked: false,
      },
    },
    visualEffects: project.timeline?.visualEffects ?? {
      filmGrain: false,
      vignette: false,
    },
    projectVibe: project.timeline?.projectVibe,
    paletteLock: project.timeline?.paletteLock ?? null,
    magneticMode: project.timeline?.magneticMode ?? true,
  };

  return recalculateTrackLayout(raw);
}

function pushUndoSnapshot(state: TimelineEditorReduxState, nextPresent: TimelineState) {
  if (state.present) {
    state.past = [...state.past.slice(-39), cloneTimeline(state.present)];
  }
  state.present = recalculateTrackLayout(nextPresent);
  state.future = [];
  state.mutationVersion += 1;
}

const initialState: TimelineEditorReduxState = {
  projectId: null,
  past: [],
  present: null,
  future: [],
  currentFrame: 0,
  isPlaying: false,
  zoomLevel: 72,
  selectedClipId: null,
  selectedWidgetId: null,
  selectedKeyframeOffset: null,
  highlightedClipIds: [],
  mutationVersion: 0,
  saveStatus: 'idle',
  saveErrorMessage: null,
  lastAgentBatch: null,
  agentFeed: [],
};

const timelineSlice = createSlice({
  name: 'timeline',
  initialState,
  reducers: {
    initTimelineFromProject(
      state,
      action: PayloadAction<{ project: ProjectDTO; scenes: SceneDTO[] }>,
    ) {
      const { project, scenes } = action.payload;
      const isNewProject = state.projectId !== project.id;
      const built = buildTimelineFromProject(project, scenes);

      if (isNewProject || !state.present) {
        state.projectId = project.id;
        state.present = built;
        state.past = [];
        state.future = [];
        state.currentFrame = 0;
        state.isPlaying = false;
        state.selectedClipId = built.visualTrack[0]?.sceneId ?? null;
        state.selectedKeyframeOffset = null;
        state.highlightedClipIds = [];
        state.saveStatus = 'idle';
        state.saveErrorMessage = null;
        state.lastAgentBatch = null;
        state.agentFeed = [];
        return;
      }

      const sceneMap = new Map(scenes.map((s) => [s.id, s]));
      state.present = recalculateTrackLayout({
        ...state.present,
        aspectRatio: project.aspectRatio,
        visualTrack: state.present.visualTrack.map((v) => {
          const fresh = sceneMap.get(v.sceneId);
          return fresh
            ? {
                ...v,
                mediaUrl: fresh.mediaUrl,
                mediaType: fresh.mediaType ?? v.mediaType ?? 'image',
                visualPrompt: fresh.visualPrompt,
              }
            : v;
        }),
        audioTrack: state.present.audioTrack.map((a) => {
          const fresh = sceneMap.get(a.sceneId);
          return fresh
            ? {
                ...a,
                audioUrl: fresh.audioUrl,
                narrationText: fresh.narrationText,
              }
            : a;
        }),
        captionTrack: {
          ...state.present.captionTrack,
          segments: state.present.captionTrack.segments.map((c) => {
            const fresh = sceneMap.get(c.sceneId);
            if (!fresh) return c;
            return {
              ...c,
              text: fresh.narrationText,
              wordTimestamps: Array.isArray(fresh.wordTimestamps)
                ? (fresh.wordTimestamps as WordTimestamp[])
                : c.wordTimestamps,
            };
          }),
        },
      });
    },

    setCurrentFrame(state, action: PayloadAction<number>) {
      const maxFrame = Math.max(0, (state.present?.totalDurationInFrames ?? 30) - 1);
      state.currentFrame = Math.max(0, Math.min(maxFrame, Math.round(action.payload)));
    },

    setIsPlaying(state, action: PayloadAction<boolean>) {
      state.isPlaying = action.payload;
    },

    setZoomLevel(state, action: PayloadAction<number>) {
      state.zoomLevel = Math.max(24, Math.min(180, Math.round(action.payload)));
    },

    setSelectedClipId(state, action: PayloadAction<string | null>) {
      state.selectedClipId = action.payload;
      state.selectedWidgetId = null;
      state.selectedKeyframeOffset = null;
    },

    setSelectedWidgetId(state, action: PayloadAction<string | null>) {
      state.selectedWidgetId = action.payload;
      state.selectedKeyframeOffset = null;
    },

    setSelectedKeyframeOffset(state, action: PayloadAction<number | null>) {
      state.selectedKeyframeOffset = action.payload;
    },

    clearHighlightedClips(state) {
      state.highlightedClipIds = [];
    },

    setSaveStatus(
      state,
      action: PayloadAction<{ status: TimelineSaveStatus; errorMessage?: string | null }>,
    ) {
      state.saveStatus = action.payload.status;
      state.saveErrorMessage = action.payload.errorMessage ?? null;
    },

    toggleClipLock(
      state,
      action: PayloadAction<{
        track: 'visuals' | 'captions' | 'sfx' | 'widgets';
        id: string;
      }>,
    ) {
      if (!state.present) return;
      const next = cloneTimeline(state.present);
      const { track, id } = action.payload;
      if (track === 'visuals') {
        next.visualTrack = next.visualTrack.map((c) =>
          c.sceneId === id ? { ...c, isLocked: !c.isLocked } : c,
        );
      } else if (track === 'captions') {
        next.captionTrack.segments = next.captionTrack.segments.map((s) =>
          s.sceneId === id ? { ...s, isLocked: !s.isLocked } : s,
        );
      } else if (track === 'widgets') {
        next.widgetTrack = (next.widgetTrack ?? []).map((w) =>
          w.id === id ? { ...w, isLocked: !w.isLocked } : w,
        );
      } else {
        next.sfxTrack = next.sfxTrack.map((s) =>
          s.id === id ? { ...s, isLocked: !s.isLocked } : s,
        );
      }
      pushUndoSnapshot(state, next);
    },

    updateVisualClip(
      state,
      action: PayloadAction<{
        sceneId: string;
        cameraMotion?: CameraMotion;
        transition?: ClipTransition;
        durationInFrames?: number;
        visualPrompt?: string;
        mediaUrl?: string;
        mediaType?: MediaType;
        layoutMode?: LayoutMode;
        secondaryMediaUrl?: string | null;
        splitLabels?: [string, string];
        foregroundCutout?: ForegroundCutoutConfig | null;
      }>,
    ) {
      if (!state.present || state.present.trackControls.visuals.locked) return;
      const { sceneId, ...updates } = action.payload;
      const editedKeys = Object.keys(updates).filter(
        (k) => updates[k as keyof typeof updates] !== undefined,
      );
      const next = cloneTimeline(state.present);
      next.visualTrack = next.visualTrack.map((clip) =>
        clip.sceneId === sceneId
          ? {
              ...clip,
              ...updates,
              manuallyEditedFields: appendEditedFields(
                clip.manuallyEditedFields,
                editedKeys,
              ),
            }
          : clip,
      );
      pushUndoSnapshot(state, next);
    },

    setClipKeyframes(
      state,
      action: PayloadAction<{ sceneId: string; keyframes: ClipKeyframe[] }>,
    ) {
      if (!state.present || state.present.trackControls.visuals.locked) return;
      const { sceneId, keyframes } = action.payload;
      const normalized = [...keyframes].sort((a, b) => a.frameOffset - b.frameOffset);
      const next = cloneTimeline(state.present);
      next.visualTrack = next.visualTrack.map((clip) =>
        clip.sceneId === sceneId
          ? {
              ...clip,
              keyframes: normalized,
              manuallyEditedFields: appendEditedFields(clip.manuallyEditedFields, [
                'keyframes',
              ]),
            }
          : clip,
      );
      pushUndoSnapshot(state, next);
    },

    trimVisualClip(
      state,
      action: PayloadAction<{ sceneId: string; durationInFrames: number }>,
    ) {
      if (!state.present || state.present.trackControls.visuals.locked) return;
      const { sceneId, durationInFrames } = action.payload;
      const minFrames = state.present.fps || 30;
      const clampedFrames = Math.max(
        minFrames,
        Math.min(minFrames * 60, Math.round(durationInFrames)),
      );
      const next = cloneTimeline(state.present);
      next.visualTrack = next.visualTrack.map((clip) =>
        clip.sceneId === sceneId
          ? {
              ...clip,
              durationInFrames: clampedFrames,
              manuallyEditedFields: appendEditedFields(clip.manuallyEditedFields, [
                'durationInFrames',
              ]),
            }
          : clip,
      );
      pushUndoSnapshot(state, next);
    },

    reorderVisualClips(
      state,
      action: PayloadAction<{ fromSceneId: string; toSceneId: string }>,
    ) {
      if (!state.present || state.present.trackControls.visuals.locked) return;
      const { fromSceneId, toSceneId } = action.payload;
      if (fromSceneId === toSceneId) return;

      const next = cloneTimeline(state.present);
      const fromIdx = next.visualTrack.findIndex((c) => c.sceneId === fromSceneId);
      const toIdx = next.visualTrack.findIndex((c) => c.sceneId === toSceneId);
      if (fromIdx === -1 || toIdx === -1) return;

      const [moved] = next.visualTrack.splice(fromIdx, 1);
      if (!moved) return;
      next.visualTrack.splice(toIdx, 0, moved);
      pushUndoSnapshot(state, next);
    },

    updateAudioClip(
      state,
      action: PayloadAction<{ sceneId: string; volume?: number; narrationText?: string }>,
    ) {
      if (!state.present || state.present.trackControls.voiceover.locked) return;
      const { sceneId, volume, narrationText } = action.payload;
      const next = cloneTimeline(state.present);
      next.audioTrack = next.audioTrack.map((clip) =>
        clip.sceneId === sceneId
          ? {
              ...clip,
              ...(volume !== undefined ? { volume } : {}),
              ...(narrationText !== undefined ? { narrationText } : {}),
            }
          : clip,
      );
      if (narrationText !== undefined) {
        next.captionTrack.segments = next.captionTrack.segments.map((seg) =>
          seg.sceneId === sceneId
            ? {
                ...seg,
                text: narrationText,
                manuallyEditedFields: appendEditedFields(seg.manuallyEditedFields, [
                  'text',
                ]),
              }
            : seg,
        );
      }
      pushUndoSnapshot(state, next);
    },

    updateCaptionStyle(state, action: PayloadAction<Partial<CaptionStyleConfig>>) {
      if (!state.present || state.present.trackControls.captions.locked) return;
      const next = cloneTimeline(state.present);
      next.captionTrack.style = {
        ...next.captionTrack.style,
        ...action.payload,
      };
      pushUndoSnapshot(state, next);
    },

    setCaptionTemplate(
      state,
      action: PayloadAction<{
        templateId: CaptionTemplateId | null;
        sceneId?: string;
      }>,
    ) {
      if (!state.present || state.present.trackControls.captions.locked) return;
      const { templateId, sceneId } = action.payload;
      const next = cloneTimeline(state.present);
      if (sceneId) {
        next.captionTrack.segments = next.captionTrack.segments.map((seg) =>
          seg.sceneId === sceneId
            ? {
                ...seg,
                captionTemplate: templateId,
                manuallyEditedFields: appendEditedFields(seg.manuallyEditedFields, [
                  'captionTemplate',
                ]),
              }
            : seg,
        );
      } else {
        next.captionTrack.style = {
          ...next.captionTrack.style,
          captionTemplate: templateId,
        };
      }
      pushUndoSnapshot(state, next);
    },

    addSfxClip(
      state,
      action: PayloadAction<{
        sfxType: SfxType;
        frame: number;
        sceneId?: string;
        volume?: number;
      }>,
    ) {
      if (!state.present || state.present.trackControls.sfx.locked) return;
      const next = cloneTimeline(state.present);
      next.sfxTrack.push({
        id: `sfx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        sfxType: action.payload.sfxType,
        frame: Math.max(0, Math.round(action.payload.frame)),
        sceneId: action.payload.sceneId,
        volume: action.payload.volume ?? 0.65,
        manuallyEditedFields: ['frame', 'sfxType'],
      });
      pushUndoSnapshot(state, next);
    },

    removeSfxClip(state, action: PayloadAction<string>) {
      if (!state.present || state.present.trackControls.sfx.locked) return;
      const next = cloneTimeline(state.present);
      next.sfxTrack = next.sfxTrack.filter((s) => s.id !== action.payload);
      pushUndoSnapshot(state, next);
    },

    addWidgetClip(
      state,
      action: PayloadAction<{
        widget: Omit<WidgetClip, 'id'> & { id?: string };
        selectOnAdd?: boolean;
      }>,
    ) {
      if (!state.present || state.present.trackControls.widgets?.locked) return;
      const next = cloneTimeline(state.present);
      const id =
        action.payload.widget.id ??
        `w_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const created = {
        ...action.payload.widget,
        id,
        startFrame: Math.max(0, Math.round(action.payload.widget.startFrame)),
        durationInFrames: Math.max(
          15,
          Math.round(action.payload.widget.durationInFrames),
        ),
        manuallyEditedFields: ['startFrame', 'props'],
      } as WidgetClip;
      next.widgetTrack = [...(next.widgetTrack ?? []), created];
      pushUndoSnapshot(state, next);
      if (action.payload.selectOnAdd !== false) {
        state.selectedWidgetId = id;
      }
    },

    updateWidgetClip(
      state,
      action: PayloadAction<{
        id: string;
        startFrame?: number;
        durationInFrames?: number;
        position?: WidgetPosition;
        props?: Record<string, unknown>;
      }>,
    ) {
      if (!state.present || state.present.trackControls.widgets?.locked) return;
      const { id, startFrame, durationInFrames, position, props } = action.payload;
      const editedKeys: string[] = [];
      if (startFrame !== undefined) editedKeys.push('startFrame');
      if (durationInFrames !== undefined) editedKeys.push('durationInFrames');
      if (position !== undefined) editedKeys.push('position');
      if (props !== undefined) editedKeys.push('props');

      const next = cloneTimeline(state.present);
      next.widgetTrack = (next.widgetTrack ?? []).map((widget) => {
        if (widget.id !== id) return widget;
        return {
          ...widget,
          ...(startFrame !== undefined
            ? { startFrame: Math.max(0, Math.round(startFrame)) }
            : {}),
          ...(durationInFrames !== undefined
            ? { durationInFrames: Math.max(15, Math.round(durationInFrames)) }
            : {}),
          ...(position !== undefined ? { position } : {}),
          ...(props !== undefined
            ? { props: { ...widget.props, ...props } as WidgetClip['props'] }
            : {}),
          manuallyEditedFields: appendEditedFields(
            widget.manuallyEditedFields,
            editedKeys,
          ),
        } as WidgetClip;
      });
      pushUndoSnapshot(state, next);
    },

    removeWidgetClip(state, action: PayloadAction<string>) {
      if (!state.present || state.present.trackControls.widgets?.locked) return;
      const next = cloneTimeline(state.present);
      next.widgetTrack = (next.widgetTrack ?? []).filter(
        (w) => w.id !== action.payload,
      );
      if (state.selectedWidgetId === action.payload) {
        state.selectedWidgetId = null;
      }
      pushUndoSnapshot(state, next);
    },

    updateBgmTrack(
      state,
      action: PayloadAction<Partial<{ url: string | null; volume: number; fadeOutFrames: number }>>,
    ) {
      if (!state.present || state.present.trackControls.bgm.locked) return;
      const next = cloneTimeline(state.present);
      next.bgmTrack = {
        ...next.bgmTrack,
        ...action.payload,
      };
      pushUndoSnapshot(state, next);
    },

    toggleTrackMute(state, action: PayloadAction<ExtendedTimelineTrackKey>) {
      if (!state.present) return;
      const next = cloneTimeline(state.present);
      const key = action.payload;
      if (key === 'widgets') {
        const cur = next.trackControls.widgets ?? { muted: false, locked: false };
        next.trackControls.widgets = { ...cur, muted: !cur.muted };
      } else {
        next.trackControls[key].muted = !next.trackControls[key].muted;
      }
      pushUndoSnapshot(state, next);
    },

    toggleTrackLock(state, action: PayloadAction<ExtendedTimelineTrackKey>) {
      if (!state.present) return;
      const next = cloneTimeline(state.present);
      const key = action.payload;
      if (key === 'widgets') {
        const cur = next.trackControls.widgets ?? { muted: false, locked: false };
        next.trackControls.widgets = { ...cur, locked: !cur.locked };
      } else {
        next.trackControls[key].locked = !next.trackControls[key].locked;
      }
      pushUndoSnapshot(state, next);
    },

    applyVibePreset(state, action: PayloadAction<VibeId>) {
      if (!state.present) return;
      const next = cloneTimeline(state.present);
      const preset = getVibePreset(action.payload);
      next.projectVibe = resolveProjectVibeConfig(action.payload);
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

      const modifiedIds: string[] = [];
      next.visualTrack = next.visualTrack.map((v) => {
        if (v.isLocked) return v;
        modifiedIds.push(v.sceneId);
        return {
          ...v,
          cameraMotion: preset.cameraMotion,
          transition: preset.transition,
        };
      });

      if (preset.sfxPattern && preset.sfxPattern.length > 0 && !next.trackControls.sfx.locked) {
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

      pushUndoSnapshot(state, next);
      state.highlightedClipIds = modifiedIds;
    },

    applyColorPalette(state, action: PayloadAction<ExtractedPalette>) {
      if (!state.present) return;
      const palette = action.payload;
      const next = cloneTimeline(state.present);
      next.paletteLock = palette;
      next.captionTrack.style = {
        ...next.captionTrack.style,
        highlightColor: palette.primaryAccent,
        primaryColor: palette.lightTone,
      };
      next.projectVibe = {
        vibeId: next.projectVibe?.vibeId ?? null,
        cssFilter: next.projectVibe?.cssFilter ?? '',
        vignetteIntensity: Math.max(next.projectVibe?.vignetteIntensity ?? 0.36, 0.36),
        vignetteColor: palette.darkTone,
        overlay: next.projectVibe?.overlay ?? 'none',
        accentColor: palette.primaryAccent,
        primaryTextColor: palette.lightTone,
      };
      next.widgetTrack = (next.widgetTrack ?? []).map((w) => {
        if (w.isLocked) return w;
        if (w.type === 'NEWSPAPER_HIGHLIGHT') {
          return {
            ...w,
            props: { ...w.props, highlightColor: palette.primaryAccent },
          };
        }
        return {
          ...w,
          props: { ...w.props, accentColor: palette.primaryAccent },
        };
      });
      pushUndoSnapshot(state, next);
    },

    clearColorPaletteLock(state) {
      if (!state.present) return;
      const next = cloneTimeline(state.present);
      next.paletteLock = null;
      pushUndoSnapshot(state, next);
    },

    toggleMagneticMode(state) {
      if (!state.present) return;
      const next = cloneTimeline(state.present);
      next.magneticMode = !(next.magneticMode ?? true);
      pushUndoSnapshot(state, next);
    },

    rippleDeleteVisualClip(state, action: PayloadAction<string>) {
      if (!state.present || state.present.trackControls.visuals.locked) return;
      const sceneId = action.payload;
      const target = state.present.visualTrack.find((v) => v.sceneId === sceneId);
      if (!target || target.isLocked || state.present.visualTrack.length <= 1) {
        return;
      }
      const next = cloneTimeline(state.present);
      next.visualTrack = next.visualTrack.filter((v) => v.sceneId !== sceneId);
      next.audioTrack = next.audioTrack.filter((a) => a.sceneId !== sceneId);
      next.captionTrack.segments = next.captionTrack.segments.filter(
        (c) => c.sceneId !== sceneId,
      );
      next.sfxTrack = next.sfxTrack.filter((s) => s.sceneId !== sceneId);
      if (next.widgetTrack) {
        next.widgetTrack = next.widgetTrack.filter((w) => w.sceneId !== sceneId);
      }

      if (state.selectedClipId === sceneId) {
        state.selectedClipId = next.visualTrack[0]?.sceneId ?? null;
      }
      pushUndoSnapshot(state, next);
    },

    setBgmBeatFrames(state, action: PayloadAction<number[]>) {
      if (!state.present) return;
      const next = cloneTimeline(state.present);
      next.bgmTrack = {
        ...next.bgmTrack,
        beatFrames: action.payload,
      };
      pushUndoSnapshot(state, next);
    },

    syncCutsToBeats(
      state,
      action: PayloadAction<{ beatFrames?: number[]; toleranceFrames?: number } | undefined>,
    ) {
      if (!state.present || state.present.trackControls.visuals.locked) return;
      const beats =
        action.payload?.beatFrames ?? state.present.bgmTrack.beatFrames ?? [];
      const tolerance = action.payload?.toleranceFrames ?? 12;
      if (beats.length === 0) return;

      const next = cloneTimeline(state.present);
      const result = snapUnlockedCutsToBeats(next, beats, tolerance);
      pushUndoSnapshot(state, result.timeline);
      state.highlightedClipIds = result.snappedSceneIds;
    },

    applyAgentActions(
      state,
      action: PayloadAction<{
        summary: string;
        actions: TimelineAction[];
        instructionText?: string;
      }>,
    ) {
      if (!state.present) return;
      let next = cloneTimeline(state.present);
      const fps = next.fps || VIDEO_FPS;
      const modifiedSceneIds = new Set<string>();
      const actionRecords: AgentActionRecord[] = [];

      const sceneNumById = new Map(
        next.visualTrack.map((c, idx) => [c.sceneId, idx + 1]),
      );

      action.payload.actions.forEach((act, idx) => {
        const recordId = `act_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`;

        if ('sceneId' in act && act.sceneId) {
          const vClip = next.visualTrack.find((v) => v.sceneId === act.sceneId);
          const cSeg = next.captionTrack.segments.find(
            (c) => c.sceneId === act.sceneId,
          );
          const isCaptionOnly = act.type === 'SET_CAPTION_TEMPLATE';
          const isLocked = isCaptionOnly
            ? Boolean(cSeg?.isLocked || vClip?.isLocked)
            : Boolean(vClip?.isLocked);
          const sceneNumber = sceneNumById.get(act.sceneId) ?? 0;

          if (
            isLocked &&
            !isExplicitLockOverride(
              action.payload.instructionText,
              sceneNumber,
              act.sceneId,
            )
          ) {
            actionRecords.push({
              id: recordId,
              action: act,
              skippedLocked: true,
              reverted: false,
            });
            return;
          }
        }

        switch (act.type) {
          case 'UPDATE_SCENE_MOTION': {
            const target = next.visualTrack.find((v) => v.sceneId === act.sceneId);
            if (!target) break;
            const prevMotion = target.cameraMotion;
            next.visualTrack = next.visualTrack.map((v) =>
              v.sceneId === act.sceneId ? { ...v, cameraMotion: act.cameraMotion } : v,
            );
            modifiedSceneIds.add(act.sceneId);
            actionRecords.push({
              id: recordId,
              action: act,
              inversePatch: {
                kind: 'VISUAL_MOTION',
                sceneId: act.sceneId,
                prevMotion,
              },
            });
            break;
          }
          case 'TRIM_SCENE': {
            const target = next.visualTrack.find((v) => v.sceneId === act.sceneId);
            if (!target) break;
            const prevDurationInFrames = target.durationInFrames;
            const targetFrames = Math.max(
              fps,
              Math.round((act.durationMs / 1000) * fps),
            );
            next.visualTrack = next.visualTrack.map((v) =>
              v.sceneId === act.sceneId ? { ...v, durationInFrames: targetFrames } : v,
            );
            next = recalculateTrackLayout(next);
            modifiedSceneIds.add(act.sceneId);
            actionRecords.push({
              id: recordId,
              action: act,
              inversePatch: {
                kind: 'VISUAL_DURATION',
                sceneId: act.sceneId,
                prevDurationInFrames,
              },
            });
            break;
          }
          case 'REORDER_SCENES': {
            const prevOrderedSceneIds = next.visualTrack.map((v) => v.sceneId);
            const byId = new Map(next.visualTrack.map((v) => [v.sceneId, v]));
            const reordered = act.orderedSceneIds
              .map((id) => byId.get(id))
              .filter((v): v is NonNullable<typeof v> => Boolean(v));
            for (const clip of next.visualTrack) {
              if (!reordered.some((r) => r.sceneId === clip.sceneId)) {
                reordered.push(clip);
              }
            }
            next.visualTrack = reordered;
            next = recalculateTrackLayout(next);
            reordered.forEach((c) => modifiedSceneIds.add(c.sceneId));
            actionRecords.push({
              id: recordId,
              action: act,
              inversePatch: {
                kind: 'VISUAL_ORDER',
                prevOrderedSceneIds,
              },
            });
            break;
          }
          case 'ADD_SFX': {
            next = recalculateTrackLayout(next);
            const targetClip = next.visualTrack.find((v) => v.sceneId === act.sceneId);
            const baseFrame = targetClip?.startFrame ?? 0;
            const offsetFrames = Math.round(((act.offsetMs ?? 0) / 1000) * fps);
            const sfxId = `sfx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
            next.sfxTrack.push({
              id: sfxId,
              sceneId: act.sceneId,
              frame: Math.max(0, baseFrame + offsetFrames),
              sfxType: act.sfxType,
              volume: 0.7,
            });
            modifiedSceneIds.add(act.sceneId);
            actionRecords.push({
              id: recordId,
              action: act,
              inversePatch: {
                kind: 'REMOVE_ADDED_SFX',
                sfxId,
              },
            });
            break;
          }
          case 'UPDATE_CAPTION_STYLE': {
            const prevStyle = { ...next.captionTrack.style };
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
            actionRecords.push({
              id: recordId,
              action: act,
              inversePatch: {
                kind: 'CAPTION_STYLE',
                prevStyle,
              },
            });
            break;
          }
          case 'UPDATE_BGM': {
            const prevBgmTrack = { ...next.bgmTrack };
            next.bgmTrack = {
              ...next.bgmTrack,
              ...(act.volume !== undefined ? { volume: act.volume } : {}),
              ...(act.bgmUrl !== undefined ? { url: act.bgmUrl } : {}),
            };
            actionRecords.push({
              id: recordId,
              action: act,
              inversePatch: {
                kind: 'BGM_TRACK',
                prevBgmTrack,
              },
            });
            break;
          }
          case 'TRIGGER_REGENERATE_VISUAL': {
            const target = next.visualTrack.find((v) => v.sceneId === act.sceneId);
            const prevVisualPrompt = target?.visualPrompt;
            next.visualTrack = next.visualTrack.map((v) =>
              v.sceneId === act.sceneId ? { ...v, visualPrompt: act.newVisualPrompt } : v,
            );
            modifiedSceneIds.add(act.sceneId);
            actionRecords.push({
              id: recordId,
              action: act,
              inversePatch: {
                kind: 'VISUAL_PROMPT',
                sceneId: act.sceneId,
                prevVisualPrompt,
              },
            });
            break;
          }
          case 'UPDATE_VISUAL_EFFECTS': {
            const currentFx = next.visualEffects ?? {
              filmGrain: false,
              vignette: false,
            };
            const prevVisualEffects = { ...currentFx };
            next.visualEffects = {
              filmGrain: act.filmGrain ?? currentFx.filmGrain,
              vignette: act.vignette ?? currentFx.vignette,
            };
            actionRecords.push({
              id: recordId,
              action: act,
              inversePatch: {
                kind: 'VISUAL_EFFECTS',
                prevVisualEffects,
              },
            });
            break;
          }
          case 'SET_CAPTION_TEMPLATE': {
            if (act.sceneId) {
              const prevSeg = next.captionTrack.segments.find(
                (s) => s.sceneId === act.sceneId,
              );
              const prevTemplate = prevSeg?.captionTemplate ?? null;
              next.captionTrack.segments = next.captionTrack.segments.map((seg) =>
                seg.sceneId === act.sceneId
                  ? { ...seg, captionTemplate: act.templateId }
                  : seg,
              );
              modifiedSceneIds.add(act.sceneId);
              actionRecords.push({
                id: recordId,
                action: act,
                inversePatch: {
                  kind: 'CAPTION_TEMPLATE',
                  sceneId: act.sceneId,
                  prevTemplate,
                },
              });
            } else {
              const prevTemplate = next.captionTrack.style.captionTemplate ?? null;
              next.captionTrack.style = {
                ...next.captionTrack.style,
                captionTemplate: act.templateId,
              };
              actionRecords.push({
                id: recordId,
                action: act,
                inversePatch: {
                  kind: 'CAPTION_TEMPLATE',
                  prevTemplate,
                },
              });
            }
            break;
          }
          case 'SET_CLIP_KEYFRAMES': {
            const target = next.visualTrack.find((v) => v.sceneId === act.sceneId);
            if (!target) break;
            const prevKeyframes = target.keyframes ? [...target.keyframes] : undefined;
            const sortedKfs = [...act.keyframes].sort(
              (a, b) => a.frameOffset - b.frameOffset,
            );
            next.visualTrack = next.visualTrack.map((v) =>
              v.sceneId === act.sceneId ? { ...v, keyframes: sortedKfs } : v,
            );
            modifiedSceneIds.add(act.sceneId);
            actionRecords.push({
              id: recordId,
              action: act,
              inversePatch: {
                kind: 'CLIP_KEYFRAMES',
                sceneId: act.sceneId,
                prevKeyframes,
              },
            });
            break;
          }
          case 'SET_SPLIT_LAYOUT': {
            const target = next.visualTrack.find((v) => v.sceneId === act.sceneId);
            if (!target) break;
            const prevLayoutMode = target.layoutMode;
            const prevSecondaryMediaUrl = target.secondaryMediaUrl;
            const prevSplitLabels = target.splitLabels;
            next.visualTrack = next.visualTrack.map((v) =>
              v.sceneId === act.sceneId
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
            modifiedSceneIds.add(act.sceneId);
            actionRecords.push({
              id: recordId,
              action: act,
              inversePatch: {
                kind: 'VISUAL_LAYOUT',
                sceneId: act.sceneId,
                prevLayoutMode,
                prevSecondaryMediaUrl,
                prevSplitLabels,
              },
            });
            break;
          }
          case 'ADD_WIDGET': {
            const sceneClip = act.sceneId
              ? next.visualTrack.find((v) => v.sceneId === act.sceneId)
              : undefined;
            const startFrame = Math.max(
              0,
              Math.round(act.startFrame ?? sceneClip?.startFrame ?? 0),
            );
            const widgetId = `w_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
            const position: WidgetPosition =
              act.position ??
              (act.widgetType === 'SOCIAL_NEWS_POPUP' ? 'top' : 'center');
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
              });
            } else if (act.widgetType === 'NEWSPAPER_HIGHLIGHT') {
              list.push({
                id: widgetId,
                type: 'NEWSPAPER_HIGHLIGHT',
                startFrame,
                durationInFrames: act.durationInFrames,
                position,
                sceneId: act.sceneId,
                props: act.props as NewspaperHighlightWidgetProps,
              });
            } else {
              list.push({
                id: widgetId,
                type: 'SOCIAL_NEWS_POPUP',
                startFrame,
                durationInFrames: act.durationInFrames,
                position,
                sceneId: act.sceneId,
                props: act.props as SocialNewsPopupWidgetProps,
              });
            }
            next.widgetTrack = list;
            if (act.sceneId) {
              modifiedSceneIds.add(act.sceneId);
            }
            actionRecords.push({
              id: recordId,
              action: act,
              inversePatch: {
                kind: 'REMOVE_ADDED_WIDGET',
                widgetId,
              },
            });
            break;
          }
          case 'APPLY_VIBE': {
            const snap = {
              kind: 'VIBE_AND_PALETTE_SNAPSHOT' as const,
              prevProjectVibe: next.projectVibe ? { ...next.projectVibe } : undefined,
              prevPaletteLock: next.paletteLock ? { ...next.paletteLock } : null,
              prevVisualEffects: next.visualEffects
                ? { ...next.visualEffects }
                : undefined,
              prevCaptionStyle: { ...next.captionTrack.style },
              prevBgmTrack: { ...next.bgmTrack },
              prevVisualTrack: next.visualTrack.map((v) => ({ ...v })),
              prevWidgetTrack: next.widgetTrack ? [...next.widgetTrack] : undefined,
              prevSfxTrack: [...next.sfxTrack],
            };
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
            next.visualTrack = next.visualTrack.map((v) => {
              if (v.isLocked) return v;
              modifiedSceneIds.add(v.sceneId);
              return {
                ...v,
                cameraMotion: preset.cameraMotion,
                transition: preset.transition,
              };
            });
            actionRecords.push({
              id: recordId,
              action: act,
              inversePatch: snap,
            });
            break;
          }
          case 'APPLY_PALETTE': {
            const snap = {
              kind: 'VIBE_AND_PALETTE_SNAPSHOT' as const,
              prevProjectVibe: next.projectVibe ? { ...next.projectVibe } : undefined,
              prevPaletteLock: next.paletteLock ? { ...next.paletteLock } : null,
              prevVisualEffects: next.visualEffects
                ? { ...next.visualEffects }
                : undefined,
              prevCaptionStyle: { ...next.captionTrack.style },
              prevBgmTrack: { ...next.bgmTrack },
              prevVisualTrack: next.visualTrack.map((v) => ({ ...v })),
              prevWidgetTrack: next.widgetTrack ? [...next.widgetTrack] : undefined,
              prevSfxTrack: [...next.sfxTrack],
            };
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
              vibeId: next.projectVibe?.vibeId ?? null,
              cssFilter: next.projectVibe?.cssFilter ?? '',
              vignetteIntensity: Math.max(
                next.projectVibe?.vignetteIntensity ?? 0.36,
                0.36,
              ),
              vignetteColor: act.darkTone,
              overlay: next.projectVibe?.overlay ?? 'none',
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
            actionRecords.push({
              id: recordId,
              action: act,
              inversePatch: snap,
            });
            break;
          }
          case 'SYNC_CUTS_TO_BEATS': {
            const beats = act.beatFrames ?? next.bgmTrack.beatFrames ?? [];
            const prevDurations = next.visualTrack.map((v) => ({
              sceneId: v.sceneId,
              durationInFrames: v.durationInFrames,
            }));
            const synced = snapUnlockedCutsToBeats(
              next,
              beats,
              act.toleranceFrames ?? 12,
            );
            next = synced.timeline;
            synced.snappedSceneIds.forEach((id) => modifiedSceneIds.add(id));
            actionRecords.push({
              id: recordId,
              action: act,
              inversePatch: {
                kind: 'BEAT_SYNC_DURATIONS',
                prevDurations,
              },
            });
            break;
          }
          case 'SET_SCENE_TRANSITION': {
            const target = next.visualTrack.find((v) => v.sceneId === act.sceneId);
            if (!target) break;
            const prevTransition = target.transition;
            next.visualTrack = next.visualTrack.map((v) =>
              v.sceneId === act.sceneId ? { ...v, transition: act.transitionType } : v,
            );
            modifiedSceneIds.add(act.sceneId);
            actionRecords.push({
              id: recordId,
              action: act,
              inversePatch: {
                kind: 'SCENE_TRANSITION',
                sceneId: act.sceneId,
                prevTransition,
              },
            });
            break;
          }
          case 'ADD_FOREGROUND_CUTOUT': {
            const target = next.visualTrack.find((v) => v.sceneId === act.sceneId);
            if (!target) break;
            const prevCutout = target.foregroundCutout ?? null;
            next.visualTrack = next.visualTrack.map((v) =>
              v.sceneId === act.sceneId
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
            modifiedSceneIds.add(act.sceneId);
            actionRecords.push({
              id: recordId,
              action: act,
              inversePatch: {
                kind: 'SCENE_CUTOUT',
                sceneId: act.sceneId,
                prevCutout,
              },
            });
            break;
          }
        }
      });

      pushUndoSnapshot(state, next);
      state.highlightedClipIds = Array.from(modifiedSceneIds);
      const batch: AgentBatchRecord = {
        id: `batch_${Date.now()}`,
        summary: action.payload.summary,
        actions: action.payload.actions,
        actionRecords,
        timestamp: new Date().toISOString(),
      };
      state.lastAgentBatch = batch;
      state.agentFeed = [batch, ...state.agentFeed].slice(0, 10);
    },

    revertAgentAction(
      state,
      action: PayloadAction<{ batchId: string; actionRecordId: string }>,
    ) {
      if (!state.present) return;
      const batch = state.agentFeed.find((b) => b.id === action.payload.batchId);
      const record = batch?.actionRecords.find(
        (r) => r.id === action.payload.actionRecordId,
      );
      if (!batch || !record || record.reverted || !record.inversePatch) return;

      let next = cloneTimeline(state.present);
      const patch = record.inversePatch;
      const highlighted: string[] = [];

      switch (patch.kind) {
        case 'VISUAL_MOTION':
          next.visualTrack = next.visualTrack.map((v) =>
            v.sceneId === patch.sceneId ? { ...v, cameraMotion: patch.prevMotion } : v,
          );
          highlighted.push(patch.sceneId);
          break;
        case 'VISUAL_DURATION':
          next.visualTrack = next.visualTrack.map((v) =>
            v.sceneId === patch.sceneId
              ? { ...v, durationInFrames: patch.prevDurationInFrames }
              : v,
          );
          next = recalculateTrackLayout(next);
          highlighted.push(patch.sceneId);
          break;
        case 'VISUAL_ORDER': {
          const byId = new Map(next.visualTrack.map((v) => [v.sceneId, v]));
          const restored = patch.prevOrderedSceneIds
            .map((id) => byId.get(id))
            .filter((v): v is NonNullable<typeof v> => Boolean(v));
          for (const clip of next.visualTrack) {
            if (!restored.some((r) => r.sceneId === clip.sceneId)) {
              restored.push(clip);
            }
          }
          next.visualTrack = restored;
          next = recalculateTrackLayout(next);
          break;
        }
        case 'REMOVE_ADDED_SFX':
          next.sfxTrack = next.sfxTrack.filter((s) => s.id !== patch.sfxId);
          break;
        case 'CAPTION_STYLE':
          next.captionTrack.style = patch.prevStyle;
          break;
        case 'BGM_TRACK':
          next.bgmTrack = patch.prevBgmTrack;
          break;
        case 'VISUAL_PROMPT':
          next.visualTrack = next.visualTrack.map((v) =>
            v.sceneId === patch.sceneId
              ? { ...v, visualPrompt: patch.prevVisualPrompt }
              : v,
          );
          highlighted.push(patch.sceneId);
          break;
        case 'VISUAL_EFFECTS':
          next.visualEffects = patch.prevVisualEffects;
          break;
        case 'CAPTION_TEMPLATE':
          if (patch.sceneId) {
            next.captionTrack.segments = next.captionTrack.segments.map((seg) =>
              seg.sceneId === patch.sceneId
                ? { ...seg, captionTemplate: patch.prevTemplate }
                : seg,
            );
            highlighted.push(patch.sceneId);
          } else {
            next.captionTrack.style = {
              ...next.captionTrack.style,
              captionTemplate: patch.prevTemplate,
            };
          }
          break;
        case 'CLIP_KEYFRAMES':
          next.visualTrack = next.visualTrack.map((v) =>
            v.sceneId === patch.sceneId ? { ...v, keyframes: patch.prevKeyframes } : v,
          );
          highlighted.push(patch.sceneId);
          break;
        case 'REMOVE_ADDED_WIDGET':
          next.widgetTrack = (next.widgetTrack ?? []).filter(
            (w) => w.id !== patch.widgetId,
          );
          break;
        case 'VISUAL_LAYOUT':
          next.visualTrack = next.visualTrack.map((v) =>
            v.sceneId === patch.sceneId
              ? {
                  ...v,
                  layoutMode: patch.prevLayoutMode,
                  secondaryMediaUrl: patch.prevSecondaryMediaUrl,
                  splitLabels: patch.prevSplitLabels,
                }
              : v,
          );
          highlighted.push(patch.sceneId);
          break;
        case 'VIBE_AND_PALETTE_SNAPSHOT':
          next.projectVibe = patch.prevProjectVibe;
          next.paletteLock = patch.prevPaletteLock;
          next.visualEffects = patch.prevVisualEffects;
          next.captionTrack.style = patch.prevCaptionStyle;
          next.bgmTrack = patch.prevBgmTrack;
          next.visualTrack = patch.prevVisualTrack;
          next.widgetTrack = patch.prevWidgetTrack;
          next.sfxTrack = patch.prevSfxTrack;
          break;
        case 'SCENE_TRANSITION':
          next.visualTrack = next.visualTrack.map((v) =>
            v.sceneId === patch.sceneId ? { ...v, transition: patch.prevTransition } : v,
          );
          highlighted.push(patch.sceneId);
          break;
        case 'SCENE_CUTOUT':
          next.visualTrack = next.visualTrack.map((v) =>
            v.sceneId === patch.sceneId
              ? { ...v, foregroundCutout: patch.prevCutout ?? null }
              : v,
          );
          highlighted.push(patch.sceneId);
          break;
        case 'BEAT_SYNC_DURATIONS': {
          const prevMap = new Map(
            patch.prevDurations.map((d) => [d.sceneId, d.durationInFrames]),
          );
          next.visualTrack = next.visualTrack.map((v) => {
            const d = prevMap.get(v.sceneId);
            return d !== undefined ? { ...v, durationInFrames: d } : v;
          });
          next = recalculateTrackLayout(next);
          break;
        }
      }

      pushUndoSnapshot(state, next);
      record.reverted = true;
      if (state.lastAgentBatch?.id === batch.id) {
        const lastRec = state.lastAgentBatch.actionRecords.find(
          (r) => r.id === action.payload.actionRecordId,
        );
        if (lastRec) lastRec.reverted = true;
      }
      state.highlightedClipIds = highlighted;
    },

    undoTimeline(state) {
      if (state.past.length === 0 || !state.present) return;
      const previous = state.past[state.past.length - 1]!;
      state.past = state.past.slice(0, -1);
      state.future = [cloneTimeline(state.present), ...state.future].slice(0, 40);
      state.present = previous;
      state.mutationVersion += 1;
    },

    redoTimeline(state) {
      if (state.future.length === 0 || !state.present) return;
      const [next, ...rest] = state.future;
      if (!next) return;
      state.past = [...state.past.slice(-39), cloneTimeline(state.present)];
      state.present = next;
      state.future = rest;
      state.mutationVersion += 1;
    },

    resetTimelineState: () => initialState,
  },
});

export const {
  initTimelineFromProject,
  setCurrentFrame,
  setIsPlaying,
  setZoomLevel,
  setSelectedClipId,
  setSelectedWidgetId,
  setSelectedKeyframeOffset,
  clearHighlightedClips,
  setSaveStatus,
  toggleClipLock,
  updateVisualClip,
  setClipKeyframes,
  trimVisualClip,
  reorderVisualClips,
  updateAudioClip,
  updateCaptionStyle,
  setCaptionTemplate,
  addSfxClip,
  removeSfxClip,
  addWidgetClip,
  updateWidgetClip,
  removeWidgetClip,
  updateBgmTrack,
  toggleTrackMute,
  toggleTrackLock,
  applyVibePreset,
  applyColorPalette,
  clearColorPaletteLock,
  toggleMagneticMode,
  rippleDeleteVisualClip,
  setBgmBeatFrames,
  syncCutsToBeats,
  applyAgentActions,
  revertAgentAction,
  undoTimeline,
  redoTimeline,
  resetTimelineState,
} = timelineSlice.actions;

export const timelineReducer = timelineSlice.reducer;
