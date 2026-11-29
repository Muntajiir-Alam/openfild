import React from 'react';
import { Composition, Still } from 'remotion';
import { ThumbnailComposition } from './ThumbnailComposition';
import { VideoComposition } from './VideoComposition';
import {
  THUMBNAIL_16X9_ID,
  THUMBNAIL_9X16_ID,
  ThumbnailCompositionProps,
  VIDEO_COMPOSITION_ID,
  VIDEO_FPS,
  VideoCompositionProps,
  calculateSceneTimings,
  getVideoDimensions,
} from './types';

const defaultProps: VideoCompositionProps = {
  aspectRatio: '9:16',
  fps: VIDEO_FPS,
  bgmVolume: 0.15,
  scenes: [],
};

const defaultThumb16x9Props: ThumbnailCompositionProps = {
  backgroundImageUrl: '',
  headlineText: 'THE UNTOLD STORY',
  badgeText: 'EP 01',
  accentColor: '#22C55E',
  aspectRatio: '16:9',
};

const defaultThumb9x16Props: ThumbnailCompositionProps = {
  backgroundImageUrl: '',
  headlineText: 'WATCH THIS NOW',
  badgeText: 'SHORTS',
  accentColor: '#22C55E',
  aspectRatio: '9:16',
};

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id={VIDEO_COMPOSITION_ID}
        component={VideoComposition}
        durationInFrames={VIDEO_FPS}
        fps={VIDEO_FPS}
        width={1080}
        height={1920}
        defaultProps={defaultProps}
        calculateMetadata={({ props }) => {
          const fps = props.fps || VIDEO_FPS;
          const { width, height } = getVideoDimensions(props.aspectRatio);
          const { totalDurationInFrames } = calculateSceneTimings(props.scenes, fps);

          return {
            durationInFrames: totalDurationInFrames,
            fps,
            width,
            height,
          };
        }}
      />
      <Still
        id={THUMBNAIL_16X9_ID}
        component={ThumbnailComposition}
        width={1280}
        height={720}
        defaultProps={defaultThumb16x9Props}
      />
      <Still
        id={THUMBNAIL_9X16_ID}
        component={ThumbnailComposition}
        width={1080}
        height={1920}
        defaultProps={defaultThumb9x16Props}
      />
    </>
  );
};
