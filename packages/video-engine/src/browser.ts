export { CaptionLayer } from './components/CaptionLayer';
export { SceneLayer } from './components/SceneLayer';
export { ThumbnailComposition } from './ThumbnailComposition';
export { VideoComposition } from './VideoComposition';
export {
  CAPTION_TEMPLATES,
  getCaptionTemplatePreset,
  type CaptionTemplateDefinition,
} from './CaptionTemplates';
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
  timelineStateToCompositionProps,
} from './types';
export type {
  ComputedSceneTiming,
  ThumbnailCompositionProps,
  VideoCompositionProps,
  VideoSceneInput,
  VideoSfxInput,
} from './types';

