import React from 'react';
import { ClipTransition } from '@studio/shared-types';
import {
  AbsoluteFill,
  Easing,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';

interface TransitionLayerProps {
  transition: ClipTransition;
  isFirst: boolean;
}

export const TransitionLayer: React.FC<TransitionLayerProps> = ({
  transition,
  isFirst,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  if (isFirst || (transition !== 'paper_tear' && transition !== 'ink_splash' && transition !== 'whip_pan')) {
    return null;
  }

  const transitionFrames = Math.max(8, Math.round(fps * 0.28));
  if (frame >= transitionFrames) {
    return null;
  }

  const progress = interpolate(frame, [0, transitionFrames], [0, 1], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  if (transition === 'whip_pan') {
    const sweepOpacity = interpolate(progress, [0, 0.35, 1], [0.72, 0.45, 0], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const streakX = interpolate(progress, [0, 1], [0, -100]);
    return (
      <AbsoluteFill
        style={{
          pointerEvents: 'none',
          opacity: sweepOpacity,
          transform: `translate3d(${streakX.toFixed(1)}%, 0, 0)`,
          background:
            'linear-gradient(90deg, rgba(12,20,15,0) 0%, rgba(34,197,94,0.35) 45%, rgba(255,255,255,0.65) 55%, rgba(12,20,15,0) 100%)',
          zIndex: 14,
        }}
      />
    );
  }

  if (transition === 'paper_tear') {
    // Procedural jagged torn-paper wipe sweeping right -> offscreen
    const coverShiftPct = interpolate(progress, [0, 1], [0, 112]);
    return (
      <AbsoluteFill
        style={{
          pointerEvents: 'none',
          transform: `translate3d(${coverShiftPct.toFixed(2)}%, 0, 0)`,
          zIndex: 14,
        }}
      >
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          style={{ width: '100%', height: '100%', display: 'block' }}
        >
          {/* Warm torn paper fiber lip */}
          <polygon
            points="0,0 16,0 11,8 17,16 10,25 18,34 11,43 17,52 9,61 16,71 10,80 17,90 12,100 0,100"
            fill="#FAF5E8"
          />
          {/* Dark trailing matte backing */}
          <polygon
            points="0,0 12,0 7,8 13,16 6,25 14,34 7,43 13,52 5,61 12,71 6,80 13,90 8,100 0,100"
            fill="#0C140F"
          />
        </svg>
      </AbsoluteFill>
    );
  }

  // Procedural animated ink-splash organic radial reveal
  const splashScale = interpolate(progress, [0, 1], [1.45, 0.05]);
  const splashOpacity = interpolate(progress, [0, 0.75, 1], [0.95, 0.65, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill
      style={{
        pointerEvents: 'none',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        opacity: splashOpacity,
        zIndex: 14,
      }}
    >
      <svg
        viewBox="0 0 200 200"
        style={{
          width: '130%',
          height: '130%',
          transform: `scale(${splashScale.toFixed(4)})`,
        }}
      >
        <path
          d="M100,14 C122,12 138,28 156,36 C174,44 186,62 184,84 C182,106 192,126 176,144 C160,162 142,184 118,184 C94,184 74,178 54,166 C34,154 14,136 18,112 C22,88 14,64 32,46 C50,28 78,16 100,14 Z"
          fill="#0C140F"
        />
        <circle cx="32" cy="30" r="10" fill="#22C55E" opacity="0.65" />
        <circle cx="170" cy="40" r="8" fill="#22C55E" opacity="0.55" />
        <circle cx="164" cy="164" r="12" fill="#22C55E" opacity="0.5" />
      </svg>
    </AbsoluteFill>
  );
};
