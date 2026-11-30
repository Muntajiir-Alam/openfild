import React from 'react';
import {
  AspectRatio,
  SocialNewsPopupWidgetProps,
  WidgetPosition,
} from '@studio/shared-types';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';

interface SocialNewsPopupWidgetComponentProps
  extends SocialNewsPopupWidgetProps {
  aspectRatio: AspectRatio;
  position?: WidgetPosition;
}

export const SocialNewsPopupWidget: React.FC<SocialNewsPopupWidgetComponentProps> = ({
  variant = 'fact_card',
  title,
  body,
  handle = '@openfild',
  accentColor = '#22C55E',
  aspectRatio,
  position = 'top',
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const enterSpring = spring({
    frame,
    fps,
    config: {
      damping: 16,
      stiffness: 155,
      mass: 0.72,
    },
  });

  const exitWindow = Math.max(6, Math.round(fps * 0.28));
  const exitStart = Math.max(exitWindow, durationInFrames - exitWindow);
  const exitProgress =
    frame >= exitStart
      ? interpolate(frame, [exitStart, durationInFrames], [1, 0], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        })
      : 1;

  const slideDirection = position === 'top' ? -72 : 72;
  const translateY = interpolate(enterSpring, [0, 1], [slideDirection, 0]);
  const scale =
    interpolate(enterSpring, [0, 1], [0.92, 1]) *
    interpolate(exitProgress, [0, 1], [0.94, 1]);
  const opacity = Math.min(enterSpring, exitProgress);
  const isPortrait = aspectRatio === '9:16';

  const isTweet = variant === 'tweet';
  const isBreaking = variant === 'breaking_news';

  const cardBackground = isTweet
    ? 'rgba(255, 255, 255, 0.96)'
    : 'linear-gradient(135deg, rgba(12, 20, 15, 0.95) 0%, rgba(19, 32, 24, 0.93) 100%)';

  const primaryTextColor = isTweet ? '#111827' : '#FFFFFF';
  const secondaryTextColor = isTweet ? '#4B5563' : '#D1D5DB';

  const monogram = (title.trim()[0] || 'S').toUpperCase();

  return (
    <div
      style={{
        transform: `translate3d(0, ${translateY.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`,
        opacity,
        width: isPortrait ? 880 : 940,
        borderRadius: 24,
        background: cardBackground,
        border: isTweet
          ? '2px solid #E5E7EB'
          : `2px solid ${accentColor}`,
        boxShadow: isTweet
          ? '0 24px 54px rgba(0, 0, 0, 0.4)'
          : `0 24px 56px rgba(0, 0, 0, 0.58), 0 0 28px ${accentColor}38`,
        padding: isPortrait ? '26px 32px' : '28px 38px',
        fontFamily: '"Plus Jakarta Sans", "Inter", sans-serif',
      }}
    >
      {/* Header Row */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
          marginBottom: 14,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          {isTweet ? (
            <div
              style={{
                width: 54,
                height: 54,
                borderRadius: 999,
                backgroundColor: '#0C140F',
                color: accentColor,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 800,
                fontSize: 24,
              }}
            >
              {monogram}
            </div>
          ) : (
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                backgroundColor: isBreaking ? '#EF4444' : `${accentColor}26`,
                border: isBreaking ? 'none' : `1.5px solid ${accentColor}`,
                color: isBreaking ? '#FFFFFF' : accentColor,
                padding: '6px 16px',
                borderRadius: 999,
                fontSize: 18,
                fontWeight: 800,
                letterSpacing: '0.12em',
                textTransform: 'uppercase',
              }}
            >
              <span
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: 999,
                  backgroundColor: isBreaking ? '#FFFFFF' : accentColor,
                }}
              />
              {isBreaking ? 'BREAKING NEWS' : 'VERIFIED FACT'}
            </div>
          )}

          <div>
            <div
              style={{
                fontSize: isPortrait ? 28 : 30,
                fontWeight: 800,
                color: primaryTextColor,
                lineHeight: 1.15,
              }}
            >
              {title}
            </div>
            {isTweet && handle ? (
              <div
                style={{
                  fontSize: 20,
                  fontWeight: 600,
                  color: '#6B7280',
                  marginTop: 2,
                }}
              >
                {handle}
              </div>
            ) : null}
          </div>
        </div>

        {isTweet ? (
          <div
            style={{
              backgroundColor: accentColor,
              color: '#0C140F',
              borderRadius: 999,
              padding: '5px 14px',
              fontSize: 16,
              fontWeight: 800,
              letterSpacing: '0.06em',
            }}
          >
            VERIFIED
          </div>
        ) : null}
      </div>

      {/* Body Copy */}
      <div
        style={{
          fontSize: isPortrait ? 30 : 32,
          fontWeight: 600,
          lineHeight: 1.38,
          color: isBreaking ? '#F9FAFB' : secondaryTextColor,
        }}
      >
        {body}
      </div>
    </div>
  );
};
