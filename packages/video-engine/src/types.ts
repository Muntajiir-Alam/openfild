import {
  AspectRatio,
  BrandKitCaptionTheme,
  CameraMotion,
  CaptionStyleConfig,
  CaptionTemplateId,
  ClipKeyframe,
  ClipTransition,
  MediaType,
  SfxClip,
  TimelineState,
  VideoBrandKitInput,
  VisualEffectsConfig,
  WordTimestamp,
} from '@studio/shared-types';

export const VIDEO_COMPOSITION_ID = 'AIStudioVideo';
export const THUMBNAIL_16X9_ID = 'Thumbnail-16x9';
export const THUMBNAIL_9X16_ID = 'Thumbnail-9x16';
export const VIDEO_FPS = 30;
export const SCENE_BUFFER_MS = 150;
export const TRANSITION_FRAMES = 6;

export interface ThumbnailCompositionProps extends Record<string, unknown> {
  backgroundImageUrl: string;
  headlineText: string;
  badgeText?: string;
  accentColor: string;
  logoUrl?: string;
  aspectRatio?: AspectRatio;
}

export const DEFAULT_CAPTION_STYLE: CaptionStyleConfig = {
  font: '"Noto Sans", "Noto Sans Devanagari", "Plus Jakarta Sans", Arial, sans-serif',
  highlightColor: '#FACC15',
  position: 'bottom',
  wordsPerChunk: 3,
};

export interface VideoSceneInput {
  id: string;
  orderIndex: number;
  mediaUrl: string;
  mediaType?: MediaType;
  audioUrl: string;
  durationMs: number;
  cameraMotion: CameraMotion;
  transition?: ClipTransition;
  keyframes?: ClipKeyframe[];
  captionTemplate?: CaptionTemplateId | null;
  audioVolume?: number;
  wordTimestamps: WordTimestamp[];
}

export interface VideoSfxInput {
  id: string;
  frame: number;
  src: string;
  volume: number;
}

export interface VideoCompositionProps extends Record<string, unknown> {
  aspectRatio: AspectRatio;
  fps: number;
  bgmUrl?: string;
  bgmVolume: number;
  captionStyle?: CaptionStyleConfig;
  showCaptions?: boolean;
  showVisuals?: boolean;
  visualEffects?: VisualEffectsConfig;
  brandKit?: VideoBrandKitInput;
  sfxTrack?: VideoSfxInput[];
  scenes: VideoSceneInput[];
}

export interface ComputedSceneTiming {
  scene: VideoSceneInput;
  fromFrame: number;
  durationInFrames: number;
}

export function getVideoDimensions(aspectRatio: AspectRatio): {
  width: number;
  height: number;
} {
  if (aspectRatio === '16:9') {
    return { width: 1920, height: 1080 };
  }
  return { width: 1080, height: 1920 };
}

export function calculateSceneTimings(
  scenes: VideoSceneInput[],
  fps = VIDEO_FPS,
): {
  timings: ComputedSceneTiming[];
  totalDurationInFrames: number;
} {
  let cursorFrame = 0;
  const timings: ComputedSceneTiming[] = [];

  for (const scene of scenes) {
    const effectiveMs = Math.max(scene.durationMs, 1000);
    const durationInFrames = Math.max(Math.ceil((effectiveMs / 1000) * fps), fps);

    timings.push({
      scene,
      fromFrame: cursorFrame,
      durationInFrames,
    });

    cursorFrame += durationInFrames;
  }

  return {
    timings,
    totalDurationInFrames: Math.max(cursorFrame, fps),
  };
}

export function timelineStateToCompositionProps(
  timeline: TimelineState,
  resolveUrl?: (url: string) => string,
  brandKit?: VideoBrandKitInput,
): VideoCompositionProps {
  const resolve = resolveUrl ?? ((u: string) => u);
  const fps = timeline.fps || VIDEO_FPS;
  const controls = timeline.trackControls;

  const scenes: VideoSceneInput[] = timeline.visualTrack.map((vClip, idx) => {
    const aClip = timeline.audioTrack.find((a) => a.sceneId === vClip.sceneId);
    const cSeg = timeline.captionTrack.segments.find((c) => c.sceneId === vClip.sceneId);
    const durationMs = Math.max(1000, Math.round((vClip.durationInFrames / fps) * 1000));

    return {
      id: vClip.sceneId,
      orderIndex: vClip.orderIndex ?? idx + 1,
      mediaUrl: vClip.mediaUrl ? resolve(vClip.mediaUrl) : '',
      mediaType: vClip.mediaType ?? 'image',
      audioUrl:
        !controls.voiceover.muted && aClip?.audioUrl ? resolve(aClip.audioUrl) : '',
      durationMs,
      cameraMotion: vClip.cameraMotion,
      transition: vClip.transition,
      keyframes: vClip.keyframes,
      captionTemplate:
        cSeg?.captionTemplate ?? timeline.captionTrack.style.captionTemplate ?? null,
      audioVolume: controls.voiceover.muted ? 0 : (aClip?.volume ?? 1),
      wordTimestamps: cSeg?.wordTimestamps ?? [],
    };
  });

  const sfxTrack: VideoSfxInput[] = controls.sfx.muted
    ? []
    : timeline.sfxTrack.map((sfx: SfxClip) => ({
        id: sfx.id,
        frame: Math.max(0, Math.round(sfx.frame)),
        src: resolve(`/api/audio/sfx/${sfx.sfxType}.wav`),
        volume: sfx.volume,
      }));

  return {
    aspectRatio: timeline.aspectRatio,
    fps,
    bgmUrl:
      !controls.bgm.muted && timeline.bgmTrack.url
        ? resolve(timeline.bgmTrack.url)
        : undefined,
    bgmVolume: controls.bgm.muted ? 0 : timeline.bgmTrack.volume,
    captionStyle: timeline.captionTrack.style,
    showCaptions: !controls.captions.muted,
    showVisuals: !controls.visuals.muted,
    visualEffects: timeline.visualEffects,
    brandKit: brandKit
      ? {
          ...brandKit,
          logoUrl: brandKit.logoUrl ? resolve(brandKit.logoUrl) : null,
        }
      : undefined,
    sfxTrack,
    scenes,
  };
}
