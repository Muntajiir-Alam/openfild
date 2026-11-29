import { PayloadAction, createSlice } from '@reduxjs/toolkit';
import {
  CameraMotion,
  CaptionStyleConfig,
  ClipTransition,
  ProjectDTO,
  SceneDTO,
  SfxType,
  TimelineAction,
  TimelineState,
  TimelineTrackKey,
  WordTimestamp,
} from '@studio/shared-types';
import { DEFAULT_CAPTION_STYLE, VIDEO_FPS } from '@studio/video-engine/browser';

export interface AgentBatchRecord {
  id: string;
  summary: string;
  actions: TimelineAction[];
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

  // Preserve custom saved scene ordering if valid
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
      cameraMotion: savedV?.cameraMotion ?? scene.cameraMotion ?? 'static',
      transition: savedV?.transition ?? ('crossfade' as ClipTransition),
      visualPrompt: scene.visualPrompt,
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

  const segments = orderedScenes.map((scene, idx) => ({
    id: `cap_${scene.id}`,
    sceneId: scene.id,
    startFrame: 0,
    durationInFrames: visualTrack[idx]!.durationInFrames,
    wordTimestamps: Array.isArray(scene.wordTimestamps)
      ? (scene.wordTimestamps as WordTimestamp[])
      : [],
    text: scene.narrationText,
  }));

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
        state.saveStatus = 'idle';
        state.saveErrorMessage = null;
        state.lastAgentBatch = null;
        state.agentFeed = [];
        return;
      }

      // Sync fresh generated assets (mediaUrl/audioUrl/wordTimestamps) without wiping local edits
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
    },

    setSaveStatus(
      state,
      action: PayloadAction<{ status: TimelineSaveStatus; errorMessage?: string | null }>,
    ) {
      state.saveStatus = action.payload.status;
      state.saveErrorMessage = action.payload.errorMessage ?? null;
    },

    updateVisualClip(
      state,
      action: PayloadAction<{
        sceneId: string;
        cameraMotion?: CameraMotion;
        transition?: ClipTransition;
        durationInFrames?: number;
        visualPrompt?: string;
      }>,
    ) {
      if (!state.present || state.present.trackControls.visuals.locked) return;
      const { sceneId, ...updates } = action.payload;
      const next = cloneTimeline(state.present);
      next.visualTrack = next.visualTrack.map((clip) =>
        clip.sceneId === sceneId ? { ...clip, ...updates } : clip,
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
      const clampedFrames = Math.max(minFrames, Math.min(minFrames * 60, Math.round(durationInFrames)));
      const next = cloneTimeline(state.present);
      next.visualTrack = next.visualTrack.map((clip) =>
        clip.sceneId === sceneId ? { ...clip, durationInFrames: clampedFrames } : clip,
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
          seg.sceneId === sceneId ? { ...seg, text: narrationText } : seg,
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
      action: PayloadAction<{ summary: string; actions: TimelineAction[] }>,
    ) {
      if (!state.present) return;
      let next = cloneTimeline(state.present);
      const fps = next.fps || VIDEO_FPS;

      for (const act of action.payload.actions) {
        switch (act.type) {
          case 'UPDATE_SCENE_MOTION': {
            next.visualTrack = next.visualTrack.map((v) =>
              v.sceneId === act.sceneId ? { ...v, cameraMotion: act.cameraMotion } : v,
            );
            break;
          }
          case 'TRIM_SCENE': {
            const targetFrames = Math.max(fps, Math.round((act.durationMs / 1000) * fps));
            next.visualTrack = next.visualTrack.map((v) =>
              v.sceneId === act.sceneId ? { ...v, durationInFrames: targetFrames } : v,
            );
            next = recalculateTrackLayout(next);
            break;
          }
          case 'REORDER_SCENES': {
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
            break;
          }
          case 'ADD_SFX': {
            next = recalculateTrackLayout(next);
            const targetClip = next.visualTrack.find((v) => v.sceneId === act.sceneId);
            const baseFrame = targetClip?.startFrame ?? 0;
            const offsetFrames = Math.round(((act.offsetMs ?? 0) / 1000) * fps);
            next.sfxTrack.push({
              id: `sfx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              sceneId: act.sceneId,
              frame: Math.max(0, baseFrame + offsetFrames),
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
          case 'TRIGGER_REGENERATE_VISUAL': {
            next.visualTrack = next.visualTrack.map((v) =>
              v.sceneId === act.sceneId ? { ...v, visualPrompt: act.newVisualPrompt } : v,
            );
            break;
          }
          case 'UPDATE_VISUAL_EFFECTS': {
            const currentFx = next.visualEffects ?? {
              filmGrain: false,
              vignette: false,
            };
            next.visualEffects = {
              filmGrain: act.filmGrain ?? currentFx.filmGrain,
              vignette: act.vignette ?? currentFx.vignette,
            };
            break;
          }
        }
      }

      pushUndoSnapshot(state, next);
      const batch: AgentBatchRecord = {
        id: `batch_${Date.now()}`,
        summary: action.payload.summary,
        actions: action.payload.actions,
        timestamp: new Date().toISOString(),
      };
      state.lastAgentBatch = batch;
      state.agentFeed = [batch, ...state.agentFeed].slice(0, 10);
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
  },
});

export const {
  initTimelineFromProject,
  setCurrentFrame,
  setIsPlaying,
  setZoomLevel,
  setSelectedClipId,
  setSaveStatus,
  updateVisualClip,
  trimVisualClip,
  reorderVisualClips,
  updateAudioClip,
  updateCaptionStyle,
  addSfxClip,
  removeSfxClip,
  updateBgmTrack,
  toggleTrackMute,
  toggleTrackLock,
  applyAgentActions,
  undoTimeline,
  redoTimeline,
} = timelineSlice.actions;

export const timelineReducer = timelineSlice.reducer;

