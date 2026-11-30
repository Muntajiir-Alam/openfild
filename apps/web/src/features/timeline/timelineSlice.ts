import { PayloadAction, createSlice } from '@reduxjs/toolkit';
import {
  BgmTrackConfig,
  CameraMotion,
  CaptionStyleConfig,
  CaptionTemplateId,
  ClipKeyframe,
  ClipTransition,
  MediaType,
  ProjectDTO,
  SceneDTO,
  SfxType,
  TimelineAction,
  TimelineState,
  TimelineTrackKey,
  VisualEffectsConfig,
  WordTimestamp,
} from '@studio/shared-types';
import { DEFAULT_CAPTION_STYLE, VIDEO_FPS } from '@studio/video-engine/browser';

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
  | { kind: 'CLIP_KEYFRAMES'; sceneId: string; prevKeyframes?: ClipKeyframe[] };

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
    sfxTrack: project.timeline?.sfxTrack ?? [],
    bgmTrack: project.timeline?.bgmTrack ?? {
      url: project.bgmUrl,
      volume: project.bgmVolume ?? 0.15,
      fadeOutFrames: fps,
    },
    trackControls: project.timeline?.trackControls ?? DEFAULT_TRACK_CONTROLS,
    visualEffects: project.timeline?.visualEffects ?? {
      filmGrain: false,
      vignette: false,
    },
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
      action: PayloadAction<{ track: 'visuals' | 'captions' | 'sfx'; id: string }>,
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

    toggleTrackMute(state, action: PayloadAction<TimelineTrackKey>) {
      if (!state.present) return;
      const next = cloneTimeline(state.present);
      const key = action.payload;
      next.trackControls[key].muted = !next.trackControls[key].muted;
      pushUndoSnapshot(state, next);
    },

    toggleTrackLock(state, action: PayloadAction<TimelineTrackKey>) {
      if (!state.present) return;
      const next = cloneTimeline(state.present);
      const key = action.payload;
      next.trackControls[key].locked = !next.trackControls[key].locked;
      pushUndoSnapshot(state, next);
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
  updateBgmTrack,
  toggleTrackMute,
  toggleTrackLock,
  applyAgentActions,
  revertAgentAction,
  undoTimeline,
  redoTimeline,
  resetTimelineState,
} = timelineSlice.actions;

export const timelineReducer = timelineSlice.reducer;
