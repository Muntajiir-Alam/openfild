import React from 'react';
import {
  CameraMotion,
  CutoutPosition,
  ForegroundCutoutConfig,
} from '@studio/shared-types';
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';

interface CutoutLayerProps {
  cutout?: ForegroundCutoutConfig | null;
  cameraMotion: CameraMotion;
  visible?: boolean;
}

function getCutoutPlacement(position: CutoutPosition): React.CSSProperties {
  switch (position) {
    case 'bottom-left':
      return {
        justifyContent: 'flex-end',
        alignItems: 'flex-start',
        paddingBottom: '12%',
        paddingLeft: '6%',
      };
    case 'bottom-right':
      return {
        justifyContent: 'flex-end',
        alignItems: 'flex-end',
        paddingBottom: '12%',
        paddingRight: '6%',
      };
    case 'left':
      return {
        justifyContent: 'center',
        alignItems: 'flex-start',
        paddingLeft: '6%',
      };
    case 'right':
      return {
        justifyContent: 'center',
        alignItems: 'flex-end',
        paddingRight: '6%',
      };
    case 'center':
    default:
      return {
        justifyContent: 'center',
        alignItems: 'center',
      };
  }
}

export const CutoutLayer: React.FC<CutoutLayerProps> = ({
  cutout,
  cameraMotion,
  visible = true,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  if (!cutout || !cutout.imageUrl || !visible) {
    return null;
  }

  const depth = Math.max(1.1, Math.min(2.0, cutout.depthSpeed || 1.45));
  const baseScale = Math.max(0.3, Math.min(2.0, cutout.scale || 0.85));
  const progress = Math.min(Math.max(frame / Math.max(durationInFrames - 1, 1), 0), 1);

  const enterSpring = spring({
    frame,
    fps,
    config: {
      damping: 15,
      stiffness: 130,
      mass: 0.78,
    },
  });

  // Parallax foreground moves proportionally faster than the 1.0x background layer
  let depthScale = baseScale * interpolate(progress, [0, 1], [1.0, 1.0 + 0.08 * depth]);
  let parallaxX = 0;
  let parallaxY = interpolate(enterSpring, [0, 1], [36, 0]);

  if (cameraMotion === 'pan_left') {
    parallaxX = interpolate(progress, [0, 1], [4.5 * depth, -4.5 * depth]);
  } else if (cameraMotion === 'pan_right') {
    parallaxX = interpolate(progress, [0, 1], [-4.5 * depth, 4.5 * depth]);
  } else if (cameraMotion === 'zoom_out') {
    depthScale = baseScale * interpolate(progress, [0, 1], [1.0 + 0.09 * depth, 1.0]);
  } else if (cameraMotion === 'dynamic_action') {
    depthScale =
      baseScale *
      (interpolate(enterSpring, [0, 1], [0.92, 1.04]) +
        interpolate(progress, [0, 1], [0, 0.07 * depth]));
  }

  const placement = getCutoutPlacement(cutout.position ?? 'center');

  return (
    <AbsoluteFill
      style={{
        pointerEvents: 'none',
        display: 'flex',
        flexDirection: 'column',
        ...placement,
        zIndex: 8,
      }}
    >
      <Img
        src={cutout.imageUrl}
        style={{
          maxWidth: '68%',
          maxHeight: '64%',
          objectFit: 'contain',
          opacity: enterSpring,
          transform: `translate3d(${parallaxX.toFixed(2)}%, ${parallaxY.toFixed(1)}px, 0) scale(${depthScale.toFixed(4)})`,
          transformOrigin: 'center center',
          filter: 'drop-shadow(0 18px 24px rgba(0, 0, 0, 0.45))',
        }}
      />
    </AbsoluteFill>
  );
};
