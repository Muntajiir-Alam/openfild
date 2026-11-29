import React from 'react';
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { TRANSITION_FRAMES, VideoSceneInput } from '../types';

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
  let rotateDeg = 0;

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
        opacity: visible ? opacity : 0,
      }}
    >
      {scene.mediaUrl ? (
        <Img
          src={scene.mediaUrl}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            transform: `scale(${scale.toFixed(4)}) translateX(${(translateX + slideOffsetPct).toFixed(2)}%) rotate(${rotateDeg.toFixed(2)}deg)`,
            transformOrigin: 'center center',
          }}
        />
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
