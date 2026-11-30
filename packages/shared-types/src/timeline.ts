import { z } from 'zod';
import {
  AspectRatio,
  MediaType,
  WordTimestamp,
} from './domain';
import { CAMERA_MOTIONS, CameraMotion } from './schemas/scriptAnalysis.schema';

export const AGENT_MACRO_IDS = [
  'VIRAL_SHORTS',
  'CINEMATIC',
  'AUTO_SFX',
  'FIX_BORING',
  'HOOK_BOOSTER',
] as const;
export type AgentMacroId = (typeof AGENT_MACRO_IDS)[number];

export const SFX_TYPES = ['whoosh', 'pop', 'riser'] as const;
export type SfxType = (typeof SFX_TYPES)[number];

export const CLIP_TRANSITIONS = ['none', 'crossfade', 'slide'] as const;
export type ClipTransition = (typeof CLIP_TRANSITIONS)[number];

export const CAPTION_POSITIONS = ['bottom', 'center', 'top'] as const;
export type CaptionPosition = (typeof CAPTION_POSITIONS)[number];

export const CAPTION_TEMPLATE_IDS = [
  'HORMOZI',
  'MINIMAL_CLEAN',
  'NEON_GLOW',
  'KARAOKE_BAR',
] as const;
export type CaptionTemplateId = (typeof CAPTION_TEMPLATE_IDS)[number];

export interface ClipKeyframe {
  frameOffset: number;
  scale: number;
  x: number;
  y: number;
  opacity: number;
}

export const TIMELINE_TRACK_KEYS = [
  'captions',
  'visuals',
  'voiceover',
  'sfx',
  'bgm',
] as const;
export type TimelineTrackKey = (typeof TIMELINE_TRACK_KEYS)[number];

export interface VisualClip {
  id: string;
  sceneId: string;
  orderIndex: number;
  startFrame: number;
  durationInFrames: number;
  mediaUrl: string | null;
  mediaType?: MediaType;
  cameraMotion: CameraMotion;
  transition: ClipTransition;
  visualPrompt?: string;
  keyframes?: ClipKeyframe[];
  isLocked?: boolean;
  manuallyEditedFields?: string[];
}

export interface AudioClip {
  id: string;
  sceneId: string;
  startFrame: number;
  durationInFrames: number;
  audioUrl: string | null;
  volume: number;
  narrationText?: string;
}

export interface CaptionSegment {
  id: string;
  sceneId: string;
  startFrame: number;
  durationInFrames: number;
  wordTimestamps: WordTimestamp[];
  text: string;
  captionTemplate?: CaptionTemplateId | null;
  isLocked?: boolean;
  manuallyEditedFields?: string[];
}

export interface CaptionStyleConfig {
  font: string;
  highlightColor: string;
  position: CaptionPosition;
  wordsPerChunk: number;
  captionTemplate?: CaptionTemplateId | null;
}

export interface SfxClip {
  id: string;
  sceneId?: string;
  frame: number;
  sfxType: SfxType;
  volume: number;
  isLocked?: boolean;
  manuallyEditedFields?: string[];
}

export interface BgmTrackConfig {
  url: string | null;
  volume: number;
  fadeOutFrames: number;
}

export interface TrackControlState {
  muted: boolean;
  locked: boolean;
}

export interface VisualEffectsConfig {
  filmGrain: boolean;
  vignette: boolean;
}

export interface TimelineState {
  fps: number;
  aspectRatio: AspectRatio;
  totalDurationInFrames: number;
  visualTrack: VisualClip[];
  audioTrack: AudioClip[];
  captionTrack: {
    segments: CaptionSegment[];
    style: CaptionStyleConfig;
  };
  sfxTrack: SfxClip[];
  bgmTrack: BgmTrackConfig;
  trackControls: Record<TimelineTrackKey, TrackControlState>;
  visualEffects?: VisualEffectsConfig;
}

export const ClipKeyframeSchema = z.object({
  frameOffset: z.number().int().min(0).max(3600),
  scale: z.number().min(0.2).max(4),
  x: z.number().min(-100).max(100),
  y: z.number().min(-100).max(100),
  opacity: z.number().min(0).max(1),
});

export const TimelineActionSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('UPDATE_SCENE_MOTION'),
    sceneId: z.string().min(1),
    cameraMotion: z.enum(CAMERA_MOTIONS),
  }),
  z.object({
    type: z.literal('TRIM_SCENE'),
    sceneId: z.string().min(1),
    durationMs: z.number().min(1000).max(60000),
  }),
  z.object({
    type: z.literal('REORDER_SCENES'),
    orderedSceneIds: z.array(z.string().min(1)).min(1),
  }),
  z.object({
    type: z.literal('ADD_SFX'),
    sceneId: z.string().min(1),
    sfxType: z.enum(SFX_TYPES),
    offsetMs: z.number().min(-5000).max(60000).optional(),
  }),
  z.object({
    type: z.literal('UPDATE_CAPTION_STYLE'),
    highlightColor: z.string().min(3).max(40).optional(),
    wordsPerChunk: z.number().int().min(1).max(7).optional(),
    position: z.enum(CAPTION_POSITIONS).optional(),
    font: z.string().min(1).max(120).optional(),
  }),
  z.object({
    type: z.literal('UPDATE_BGM'),
    volume: z.number().min(0).max(1).optional(),
    bgmUrl: z.string().nullable().optional(),
  }),
  z.object({
    type: z.literal('TRIGGER_REGENERATE_VISUAL'),
    sceneId: z.string().min(1),
    newVisualPrompt: z.string().min(5).max(1000),
  }),
  z.object({
    type: z.literal('UPDATE_VISUAL_EFFECTS'),
    filmGrain: z.boolean().optional(),
    vignette: z.boolean().optional(),
  }),
  z.object({
    type: z.literal('SET_CAPTION_TEMPLATE'),
    templateId: z.enum(CAPTION_TEMPLATE_IDS),
    sceneId: z.string().min(1).optional(),
  }),
  z.object({
    type: z.literal('SET_CLIP_KEYFRAMES'),
    sceneId: z.string().min(1),
    keyframes: z.array(ClipKeyframeSchema).min(1).max(20),
  }),
]);

export type TimelineAction = z.infer<typeof TimelineActionSchema>;

export const AgentEditPlanSchema = z.object({
  summary: z.string().min(3).max(400),
  actions: z.array(TimelineActionSchema).min(1).max(20),
});

export type AgentEditPlan = z.infer<typeof AgentEditPlanSchema>;

export interface AgentEditResponse {
  summary: string;
  actions: TimelineAction[];
  queuedJobIds: string[];
}
