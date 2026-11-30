export { CaptionLayer } from './components/CaptionLayer';
export { CutoutLayer } from './components/CutoutLayer';
export { SceneLayer } from './components/SceneLayer';
export { TransitionLayer } from './components/TransitionLayer';
export { ThumbnailComposition } from './ThumbnailComposition';
export {
  snapUnlockedCutsToBeats,
  type BeatSyncResult,
} from './beatSync';
export { VideoComposition } from './VideoComposition';
export { AnimatedCounterWidget } from './widgets/AnimatedCounterWidget';
export { NewspaperHighlightWidget } from './widgets/NewspaperHighlightWidget';
export { SocialNewsPopupWidget } from './widgets/SocialNewsPopupWidget';
export { WidgetLayer } from './widgets/WidgetLayer';
export {
  CAPTION_TEMPLATES,
  getCaptionTemplatePreset,
  type CaptionTemplateDefinition,
} from './CaptionTemplates';
export {
  VIBE_PRESETS,
  VIBE_PRESET_LIST,
  getVibePreset,
  resolveProjectVibeConfig,
  type VibePresetDefinition,
} from './vibes';
export {
  DEFAULT_CAPTION_STYLE,
  SCENE_BUFFER_MS,
  THUMBNAIL_16X9_ID,
  THUMBNAIL_9X16_ID,
  TRANSITION_FRAMES,
  VIDEO_COMPOSITION_ID,
  VIDEO_FPS,
  calculateSceneTimings,
  getVideoDimensions,
  scaleCompositionPropsToFps,
  timelineStateToCompositionProps,
} from './types';
export type {
  ComputedSceneTiming,
  ThumbnailCompositionProps,
  VideoCompositionProps,
  VideoSceneInput,
  VideoSfxInput,
  VideoWidgetInput,
} from './types';

