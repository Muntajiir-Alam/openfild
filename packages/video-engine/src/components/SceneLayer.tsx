import React from 'react';
import { ClipKeyframe } from '@studio/shared-types';
import {
  AbsoluteFill,
  Easing,
  Img,
  OffthreadVideo,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { TRANSITION_FRAMES, VideoSceneInput } from '../types';

function normalizeKeyframes(keyframes: ClipKeyframe[]): ClipKeyframe[] {
  const sorted = [...keyframes].sort((a, b) => a.frameOffset - b.frameOffset);
  const deduped: ClipKeyframe[] = [];
  for (const kf of sorted) {
    const prev = deduped[deduped.length - 1];
    if (prev && prev.frameOffset === kf.frameOffset) {
      deduped[deduped.length - 1] = kf;
    } else {
      deduped.push(kf);
    }
  }
  return deduped;
}

interface SceneLayerProps {
  scene: VideoSceneInput;
  isFirst: boolean;
  isLast: boolean;
  visible?: boolean;
}

export const SceneLayer: React.FC<SceneLayerProps> = ({
  scene,
  isFirst,
  isLast,
  visible = true,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const progress = Math.min(Math.max(frame / Math.max(durationInFrames - 1, 1), 0), 1);

  const springValue = spring({
    frame,
    fps,
    config: {
      damping: 18,
      stiffness: 90,
      mass: 0.9,
    },
  });

  let scale = 1;
  let translateX = 0;
  let translateY = 0;
  let rotateDeg = 0;
  let keyframeOpacity = 1;

  const hasKeyframes = Array.isArray(scene.keyframes) && scene.keyframes.length > 0;

  if (hasKeyframes) {
    const kfs = normalizeKeyframes(scene.keyframes!);
    if (kfs.length === 1) {
      scale = kfs[0]!.scale;
      translateX = kfs[0]!.x;
      translateY = kfs[0]!.y;
      keyframeOpacity = kfs[0]!.opacity;
    } else {
      const inputRange = kfs.map((k) => k.frameOffset);
      const bezier = Easing.bezier(0.25, 0.1, 0.25, 1);
      scale = interpolate(
        frame,
        inputRange,
        kfs.map((k) => k.scale),
        { easing: bezier, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
      );
      translateX = interpolate(
        frame,
        inputRange,
        kfs.map((k) => k.x),
        { easing: bezier, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
      );
      translateY = interpolate(
        frame,
        inputRange,
        kfs.map((k) => k.y),
        { easing: bezier, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
      );
      keyframeOpacity = interpolate(
        frame,
        inputRange,
        kfs.map((k) => k.opacity),
        { easing: bezier, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
      );
    }
  } else {
    switch (scene.cameraMotion) {
      case 'zoom_in':
        scale = interpolate(progress, [0, 1], [1.0, 1.15]);
        break;
      case 'zoom_out':
        scale = interpolate(progress, [0, 1], [1.15, 1.0]);
        break;
      case 'pan_left':
        scale = 1.12;
        translateX = interpolate(progress, [0, 1], [3.5, -3.5]);
        break;
      case 'pan_right':
        scale = 1.12;
        translateX = interpolate(progress, [0, 1], [-3.5, 3.5]);
        break;
      case 'dynamic_action':
        scale =
          interpolate(springValue, [0, 1], [1.02, 1.08]) +
          interpolate(progress, [0, 1], [0, 0.08]);
        rotateDeg = interpolate(progress, [0, 0.5, 1], [-0.9, 0.9, -0.4]);
        break;
      case 'static':
      default:
        scale = interpolate(progress, [0, 1], [1.0, 1.04]);
        break;
    }
  }

  const transitionType = scene.transition ?? 'crossfade';
  let opacity = 1;
  let slideOffsetPct = 0;

  if (transitionType !== 'none') {
    if (!isFirst && frame < TRANSITION_FRAMES) {
      opacity = interpolate(frame, [0, TRANSITION_FRAMES], [0, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      });
      if (transitionType === 'slide') {
        slideOffsetPct = interpolate(frame, [0, TRANSITION_FRAMES], [12, 0], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        });
      }
    } else if (!isLast && frame > durationInFrames - TRANSITION_FRAMES) {
      opacity = interpolate(
        frame,
        [durationInFrames - TRANSITION_FRAMES, durationInFrames],
        [1, 0],
        {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        },
      );
    }
  }

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#0C140F',
        overflow: 'hidden',
        opacity: visible ? Math.max(0, Math.min(1, opacity * keyframeOpacity)) : 0,
      }}
    >
      {scene.mediaUrl ? (
        scene.mediaType === 'video' ? (
          <OffthreadVideo
            src={scene.mediaUrl}
            muted={true}
            startFrom={0}
            endAt={durationInFrames}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              transform: hasKeyframes
                ? `scale(${scale.toFixed(4)}) translate3d(${(translateX + slideOffsetPct).toFixed(2)}%, ${translateY.toFixed(2)}%, 0)`
                : slideOffsetPct !== 0
                  ? `translateX(${slideOffsetPct.toFixed(2)}%)`
                  : undefined,
              transformOrigin: 'center center',
            }}
          />
        ) : (
          <Img
            src={scene.mediaUrl}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              transform: `scale(${scale.toFixed(4)}) translate3d(${(translateX + slideOffsetPct).toFixed(2)}%, ${translateY.toFixed(2)}%, 0) rotate(${rotateDeg.toFixed(2)}deg)`,
              transformOrigin: 'center center',
            }}
          />
        )
      ) : (
        <AbsoluteFill
          style={{
            background:
              'radial-gradient(circle at 30% 20%, rgba(34, 197, 94, 0.16), #0C140F 70%)',
            justifyContent: 'center',
            alignItems: 'center',
            color: '#9CA3AF',
            fontSize: 36,
            fontWeight: 600,
          }}
        >
          Scene #{scene.orderIndex} · Visual Pending
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
