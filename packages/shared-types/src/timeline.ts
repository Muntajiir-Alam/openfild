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

export const CLIP_TRANSITIONS = [
  'none',
  'fade',
  'crossfade',
  'slide',
  'whip_pan',
  'paper_tear',
  'ink_splash',
  'glitch',
] as const;
export type ClipTransition = (typeof CLIP_TRANSITIONS)[number];

export const CUTOUT_POSITIONS = [
  'center',
  'bottom-left',
  'bottom-right',
  'left',
  'right',
] as const;
export type CutoutPosition = (typeof CUTOUT_POSITIONS)[number];

export interface ForegroundCutoutConfig {
  imageUrl: string;
  depthSpeed: number;
  position: CutoutPosition;
  scale: number;
}

export const VIBE_IDS = [
  'DARK_MYSTERY',
  'VINTAGE_DOC',
  'VIRAL_EXPLAINER',
  'CYBERPUNK_TECH',
  'CLEAN_CINEMATIC',
] as const;
export type VibeId = (typeof VIBE_IDS)[number];

export const VIBE_OVERLAYS = [
  'none',
  'film_grain',
  'dust',
  'light_leak',
  'glitch',
] as const;
export type VibeOverlayType = (typeof VIBE_OVERLAYS)[number];

export const CAPTION_POSITIONS = ['bottom', 'center', 'top'] as const;
export type CaptionPosition = (typeof CAPTION_POSITIONS)[number];

export const CAPTION_TEMPLATE_IDS = [
  'HORMOZI',
  'MINIMAL_CLEAN',
  'NEON_GLOW',
  'KARAOKE_BAR',
] as const;
export type CaptionTemplateId = (typeof CAPTION_TEMPLATE_IDS)[number];

export const LAYOUT_MODES = ['full', 'split_vertical', 'split_horizontal'] as const;
export type LayoutMode = (typeof LAYOUT_MODES)[number];

export const WIDGET_TYPES = [
  'ANIMATED_COUNTER',
  'NEWSPAPER_HIGHLIGHT',
  'SOCIAL_NEWS_POPUP',
] as const;
export type WidgetType = (typeof WIDGET_TYPES)[number];

export const WIDGET_POSITIONS = ['top', 'center', 'bottom'] as const;
export type WidgetPosition = (typeof WIDGET_POSITIONS)[number];

export const SOCIAL_NEWS_VARIANTS = [
  'tweet',
  'breaking_news',
  'fact_card',
] as const;
export type SocialNewsVariant = (typeof SOCIAL_NEWS_VARIANTS)[number];

export interface AnimatedCounterWidgetProps {
  startValue: number;
  endValue: number;
  prefix?: string;
  suffix?: string;
  label: string;
  accentColor: string;
}

export interface NewspaperHighlightWidgetProps {
  headline: string;
  highlightedPhrase: string;
  sourceName?: string;
  highlightColor: string;
}

export interface SocialNewsPopupWidgetProps {
  variant: SocialNewsVariant;
  title: string;
  body: string;
  handle?: string;
  accentColor: string;
  triggerPopSfx?: boolean;
}

export type WidgetPropsUnion =
  | AnimatedCounterWidgetProps
  | NewspaperHighlightWidgetProps
  | SocialNewsPopupWidgetProps;

export type WidgetClip =
  | {
      id: string;
      type: 'ANIMATED_COUNTER';
      startFrame: number;
      durationInFrames: number;
      position: WidgetPosition;
      props: AnimatedCounterWidgetProps;
      sceneId?: string;
      isLocked?: boolean;
      manuallyEditedFields?: string[];
    }
  | {
      id: string;
      type: 'NEWSPAPER_HIGHLIGHT';
      startFrame: number;
      durationInFrames: number;
      position: WidgetPosition;
      props: NewspaperHighlightWidgetProps;
      sceneId?: string;
      isLocked?: boolean;
      manuallyEditedFields?: string[];
    }
  | {
      id: string;
      type: 'SOCIAL_NEWS_POPUP';
      startFrame: number;
      durationInFrames: number;
      position: WidgetPosition;
      props: SocialNewsPopupWidgetProps;
      sceneId?: string;
      isLocked?: boolean;
      manuallyEditedFields?: string[];
    };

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
export type ExtendedTimelineTrackKey = TimelineTrackKey | 'widgets';

export interface VisualClip {
  id: string;
  sceneId: string;
  orderIndex: number;
  startFrame: number;
  durationInFrames: number;
  mediaUrl: string | null;
  mediaType?: MediaType;
  layoutMode?: LayoutMode;
  secondaryMediaUrl?: string | null;
  splitLabels?: [string, string];
  foregroundCutout?: ForegroundCutoutConfig | null;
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
  primaryColor?: string;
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
  beatFrames?: number[];
}

export interface TrackControlState {
  muted: boolean;
  locked: boolean;
}

export interface VisualEffectsConfig {
  filmGrain: boolean;
  vignette: boolean;
}

export interface ProjectVibeConfig {
  vibeId?: VibeId | null;
  cssFilter: string;
  vignetteIntensity: number;
  vignetteColor?: string;
  overlay: VibeOverlayType;
  accentColor?: string;
  primaryTextColor?: string;
}

export interface ExtractedPalette {
  primaryAccent: string;
  darkTone: string;
  lightTone: string;
  sourceLabel?: string;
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
  widgetTrack?: WidgetClip[];
  sfxTrack: SfxClip[];
  bgmTrack: BgmTrackConfig;
  trackControls: Record<TimelineTrackKey, TrackControlState> & {
    widgets?: TrackControlState;
  };
  visualEffects?: VisualEffectsConfig;
  projectVibe?: ProjectVibeConfig;
  paletteLock?: ExtractedPalette | null;
  magneticMode?: boolean;
}

export const AnimatedCounterPropsSchema = z.object({
  startValue: z.number(),
  endValue: z.number(),
  prefix: z.string().max(16).optional(),
  suffix: z.string().max(24).optional(),
  label: z.string().min(1).max(80),
  accentColor: z.string().min(3).max(40).default('#22C55E'),
});

export const NewspaperHighlightPropsSchema = z.object({
  headline: z.string().min(2).max(200),
  highlightedPhrase: z.string().min(1).max(120),
  sourceName: z.string().max(60).optional(),
  highlightColor: z.string().min(3).max(40).default('#FACC15'),
});

export const SocialNewsPopupPropsSchema = z.object({
  variant: z.enum(SOCIAL_NEWS_VARIANTS),
  title: z.string().min(1).max(120),
  body: z.string().min(1).max(280),
  handle: z.string().max(60).optional(),
  accentColor: z.string().min(3).max(40).default('#22C55E'),
  triggerPopSfx: z.boolean().optional(),
});

export const WidgetPropsSchema = z.union([
  AnimatedCounterPropsSchema,
  NewspaperHighlightPropsSchema,
  SocialNewsPopupPropsSchema,
]);

export const WidgetClipSchema = z.discriminatedUnion('type', [
  z.object({
    id: z.string().min(1),
    type: z.literal('ANIMATED_COUNTER'),
    startFrame: z.number().int().nonnegative(),
    durationInFrames: z.number().int().min(15).max(3600),
    position: z.enum(WIDGET_POSITIONS),
    props: AnimatedCounterPropsSchema,
    sceneId: z.string().optional(),
    isLocked: z.boolean().optional(),
    manuallyEditedFields: z.array(z.string()).optional(),
  }),
  z.object({
    id: z.string().min(1),
    type: z.literal('NEWSPAPER_HIGHLIGHT'),
    startFrame: z.number().int().nonnegative(),
    durationInFrames: z.number().int().min(15).max(3600),
    position: z.enum(WIDGET_POSITIONS),
    props: NewspaperHighlightPropsSchema,
    sceneId: z.string().optional(),
    isLocked: z.boolean().optional(),
    manuallyEditedFields: z.array(z.string()).optional(),
  }),
  z.object({
    id: z.string().min(1),
    type: z.literal('SOCIAL_NEWS_POPUP'),
    startFrame: z.number().int().nonnegative(),
    durationInFrames: z.number().int().min(15).max(3600),
    position: z.enum(WIDGET_POSITIONS),
    props: SocialNewsPopupPropsSchema,
    sceneId: z.string().optional(),
    isLocked: z.boolean().optional(),
    manuallyEditedFields: z.array(z.string()).optional(),
  }),
]);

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
  z.object({
    type: z.literal('ADD_WIDGET'),
    widgetType: z.enum(WIDGET_TYPES),
    sceneId: z.string().min(1).optional(),
    startFrame: z.number().int().nonnegative().optional(),
    durationInFrames: z.number().int().min(15).max(3600),
    position: z.enum(WIDGET_POSITIONS).optional(),
    props: WidgetPropsSchema,
  }),
  z.object({
    type: z.literal('SET_SPLIT_LAYOUT'),
    sceneId: z.string().min(1),
    layoutMode: z.enum(LAYOUT_MODES),
    secondaryMediaUrl: z.string().nullable().optional(),
    splitLabels: z
      .tuple([z.string().min(1).max(40), z.string().min(1).max(40)])
      .optional(),
  }),
  z.object({
    type: z.literal('APPLY_VIBE'),
    vibeId: z.enum(VIBE_IDS),
  }),
  z.object({
    type: z.literal('APPLY_PALETTE'),
    primaryAccent: z.string().min(3).max(40),
    darkTone: z.string().min(3).max(40),
    lightTone: z.string().min(3).max(40),
    sourceLabel: z.string().max(120).optional(),
  }),
  z.object({
    type: z.literal('SYNC_CUTS_TO_BEATS'),
    beatFrames: z.array(z.number().int().nonnegative()).optional(),
    toleranceFrames: z.number().int().min(1).max(45).optional(),
  }),
  z.object({
    type: z.literal('SET_SCENE_TRANSITION'),
    sceneId: z.string().min(1),
    transitionType: z.enum(CLIP_TRANSITIONS),
  }),
  z.object({
    type: z.literal('ADD_FOREGROUND_CUTOUT'),
    sceneId: z.string().min(1),
    imageUrl: z.string().min(1),
    depthSpeed: z.number().min(1.0).max(2.2).optional(),
    position: z.enum(CUTOUT_POSITIONS).optional(),
    scale: z.number().min(0.3).max(2.0).optional(),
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
