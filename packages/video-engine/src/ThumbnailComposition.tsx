import React from 'react';
import { AbsoluteFill, Img, useVideoConfig } from 'remotion';
import { ThumbnailCompositionProps } from './types';

function splitHeadlineWords(rawHeadline: string): string[] {
  const cleaned = rawHeadline
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
  if (!cleaned) return ['WATCH', 'THIS', 'NOW'];
  return cleaned.split(' ').slice(0, 6);
}

export const ThumbnailComposition: React.FC<ThumbnailCompositionProps> = ({
  backgroundImageUrl,
  headlineText,
  badgeText,
  accentColor = '#22C55E',
  logoUrl,
  aspectRatio,
}) => {
  const { width, height } = useVideoConfig();
  const isVertical = aspectRatio ? aspectRatio === '9:16' : height > width;

  const words = splitHeadlineWords(headlineText);
  const highlightIndex = words.length > 1 ? words.length - 1 : 0;

  const padX = isVertical ? 68 : 76;
  const padY = isVertical ? 88 : 56;
  const headlineFontSize = isVertical
    ? words.length >= 5
      ? 104
      : 122
    : words.length >= 5
      ? 88
      : 102;
  const strokeWidth = isVertical ? 14 : 12;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#0B120D',
        fontFamily:
          '"Plus Jakarta Sans", "Noto Sans", "Noto Sans Devanagari", Impact, Arial, sans-serif',
        overflow: 'hidden',
      }}
    >
      {/* Full-bleed background visual with CTR contrast/saturation boost */}
      {backgroundImageUrl ? (
        <AbsoluteFill>
          <Img
            src={backgroundImageUrl}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              filter: 'contrast(1.12) saturate(1.18)',
            }}
          />
        </AbsoluteFill>
      ) : (
        <AbsoluteFill
          style={{
            background:
              'radial-gradient(circle at 25% 20%, rgba(34,197,94,0.35), #0C140F 70%)',
          }}
        />
      )}

      {/* Dark bottom + left directional gradient vignette for crisp typography */}
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(24deg, rgba(8, 13, 10, 0.94) 0%, rgba(8, 13, 10, 0.68) 44%, rgba(8, 13, 10, 0.14) 100%)',
        }}
      />
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(180deg, rgba(8, 13, 10, 0.25) 0%, rgba(8, 13, 10, 0.05) 38%, rgba(8, 13, 10, 0.9) 100%)',
        }}
      />

      {/* Subtle accent edge glow */}
      <AbsoluteFill
        style={{
          boxShadow: `inset 0 0 0 6px rgba(255,255,255,0.06)`,
        }}
      />

      {/* Top Row: Badge Pill & Optional Brand Logo Watermark */}
      <div
        style={{
          position: 'absolute',
          top: padY,
          left: padX,
          right: padX,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 24,
        }}
      >
        {badgeText?.trim() ? (
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 12,
              backgroundColor: 'rgba(12, 20, 15, 0.88)',
              border: `3px solid ${accentColor}`,
              borderRadius: 999,
              padding: isVertical ? '14px 30px' : '10px 24px',
              boxShadow: '0 12px 32px rgba(0, 0, 0, 0.55)',
            }}
          >
            <span
              style={{
                width: isVertical ? 14 : 12,
                height: isVertical ? 14 : 12,
                borderRadius: 999,
                backgroundColor: accentColor,
                boxShadow: `0 0 16px ${accentColor}`,
              }}
            />
            <span
              style={{
                color: '#FFFFFF',
                fontSize: isVertical ? 34 : 26,
                fontWeight: 900,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                lineHeight: 1,
              }}
            >
              {badgeText.trim()}
            </span>
          </div>
        ) : (
          <div />
        )}

        {logoUrl ? (
          <div
            style={{
              backgroundColor: 'rgba(12, 20, 15, 0.65)',
              borderRadius: 20,
              padding: '10px 14px',
              border: '1px solid rgba(255,255,255,0.16)',
              boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
            }}
          >
            <Img
              src={logoUrl}
              style={{
                maxWidth: isVertical ? 150 : 128,
                maxHeight: isVertical ? 96 : 80,
                objectFit: 'contain',
              }}
            />
          </div>
        ) : null}
      </div>

      {/* Bottom Headline Typography Block */}
      <div
        style={{
          position: 'absolute',
          bottom: padY,
          left: padX,
          right: padX,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          gap: isVertical ? 22 : 16,
        }}
      >
        <div
          style={{
            width: isVertical ? 130 : 104,
            height: isVertical ? 10 : 8,
            borderRadius: 999,
            backgroundColor: accentColor,
            boxShadow: `0 0 24px ${accentColor}`,
          }}
        />
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'baseline',
            columnGap: isVertical ? 24 : 20,
            rowGap: isVertical ? 10 : 8,
            maxWidth: isVertical ? '96%' : '86%',
            lineHeight: 1.03,
            letterSpacing: '-0.02em',
          }}
        >
          {words.map((word, index) => {
            const isHighlighted = index === highlightIndex;
            return (
              <span
                key={`${word}-${index}`}
                style={{
                  fontSize: headlineFontSize,
                  fontWeight: 900,
                  textTransform: 'uppercase',
                  color: isHighlighted ? accentColor : '#FFFFFF',
                  WebkitTextStroke: `${strokeWidth}px #080D0A`,
                  paintOrder: 'stroke fill',
                  textShadow:
                    '0 8px 0 #050806, 0 18px 36px rgba(0, 0, 0, 0.85)',
                }}
              >
                {word}
              </span>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};
