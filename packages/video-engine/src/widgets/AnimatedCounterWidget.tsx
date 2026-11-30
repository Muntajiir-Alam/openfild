import React from 'react';
import {
  AnimatedCounterWidgetProps,
  AspectRatio,
  WidgetPosition,
} from '@studio/shared-types';
import { Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';

interface AnimatedCounterWidgetComponentProps extends AnimatedCounterWidgetProps {
  aspectRatio: AspectRatio;
  position?: WidgetPosition;
}

function formatAnimatedNumber(
  value: number,
  startValue: number,
  endValue: number,
): string {
  const hasDecimals =
    !Number.isInteger(startValue) || !Number.isInteger(endValue);
  if (hasDecimals) {
    return value.toLocaleString('en-IN', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
  }
  return Math.round(value).toLocaleString('en-IN');
}

export const AnimatedCounterWidget: React.FC<AnimatedCounterWidgetComponentProps> = ({
  startValue,
  endValue,
  prefix = '',
  suffix = '',
  label,
  accentColor = '#22C55E',
  aspectRatio,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const enterSpring = spring({
    frame,
    fps,
    config: {
      damping: 14,
      stiffness: 165,
      mass: 0.72,
    },
  });

  const exitWindow = Math.max(6, Math.round(fps * 0.3));
  const exitStart = Math.max(exitWindow, durationInFrames - exitWindow);
  const exitProgress =
    frame >= exitStart
      ? interpolate(frame, [exitStart, durationInFrames], [1, 0], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        })
      : 1;

  const countStartFrame = Math.min(Math.round(fps * 0.12), Math.max(1, durationInFrames - 6));
  const countEndFrame = Math.max(
    countStartFrame + 6,
    Math.round(durationInFrames * 0.72),
  );

  const countProgress = interpolate(frame, [countStartFrame, countEndFrame], [0, 1], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const currentNumber = startValue + (endValue - startValue) * countProgress;
  const formatted = formatAnimatedNumber(currentNumber, startValue, endValue);

  const scale = interpolate(enterSpring, [0, 1], [0.76, 1]) * interpolate(exitProgress, [0, 1], [0.88, 1]);
  const translateY = interpolate(enterSpring, [0, 1], [28, 0]);
  const opacity = Math.min(enterSpring, exitProgress);
  const isPortrait = aspectRatio === '9:16';

  return (
    <div
      style={{
        transform: `translate3d(0, ${translateY.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`,
        opacity,
        minWidth: isPortrait ? 520 : 580,
        maxWidth: isPortrait ? 860 : 940,
        borderRadius: 999,
        padding: isPortrait ? '24px 44px' : '26px 52px',
        background:
          'linear-gradient(135deg, rgba(12, 20, 15, 0.94) 0%, rgba(18, 32, 24, 0.92) 100%)',
        border: `2.5px solid ${accentColor}`,
        boxShadow: `0 22px 54px rgba(0, 0, 0, 0.55), 0 0 32px ${accentColor}45`,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
      }}
    >
      <div
        style={{
          fontFamily: '"Plus Jakarta Sans", "Inter", sans-serif',
          fontSize: isPortrait ? 24 : 26,
          fontWeight: 700,
          letterSpacing: '0.14em',
          textTransform: 'uppercase',
          color: '#D1FAE5',
          textAlign: 'center',
        }}
      >
        {label}
      </div>

      <div
        style={{
          fontFamily: '"Plus Jakarta Sans", "Inter", monospace',
          fontSize: isPortrait ? 72 : 82,
          fontWeight: 900,
          lineHeight: 1.02,
          letterSpacing: '-0.02em',
          color: '#FFFFFF',
          textShadow: `0 4px 20px ${accentColor}55`,
          fontVariantNumeric: 'tabular-nums',
          textAlign: 'center',
          whiteSpace: 'nowrap',
        }}
      >
        {prefix ? <span style={{ color: accentColor }}>{prefix}</span> : null}
        {formatted}
        {suffix ? (
          <span style={{ color: accentColor, marginLeft: 8 }}>{suffix}</span>
        ) : null}
      </div>

      {/* Animated accent progress bar */}
      <div
        style={{
          width: '68%',
          height: 6,
          borderRadius: 999,
          backgroundColor: 'rgba(255, 255, 255, 0.12)',
          overflow: 'hidden',
          marginTop: 4,
        }}
      >
        <div
          style={{
            width: '100%',
            height: '100%',
            backgroundColor: accentColor,
            transform: `scaleX(${countProgress.toFixed(4)})`,
            transformOrigin: 'left center',
          }}
        />
      </div>
    </div>
  );
};
