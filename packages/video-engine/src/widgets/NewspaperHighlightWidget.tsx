import React from 'react';
import {
  AspectRatio,
  NewspaperHighlightWidgetProps,
} from '@studio/shared-types';
import { Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';

interface NewspaperHighlightWidgetComponentProps
  extends NewspaperHighlightWidgetProps {
  aspectRatio: AspectRatio;
}

function splitHeadlineByPhrase(
  headline: string,
  phrase: string,
): { before: string; match: string; after: string } | null {
  const cleanPhrase = phrase.trim();
  if (!cleanPhrase) return null;
  const idx = headline.toLowerCase().indexOf(cleanPhrase.toLowerCase());
  if (idx === -1) return null;
  return {
    before: headline.slice(0, idx),
    match: headline.slice(idx, idx + cleanPhrase.length),
    after: headline.slice(idx + cleanPhrase.length),
  };
}

export const NewspaperHighlightWidget: React.FC<
  NewspaperHighlightWidgetComponentProps
> = ({
  headline,
  highlightedPhrase,
  sourceName = 'HISTORICAL ARCHIVE',
  highlightColor = '#FACC15',
  aspectRatio,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const enterSpring = spring({
    frame,
    fps,
    config: {
      damping: 15,
      stiffness: 135,
      mass: 0.85,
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

  const highlightStart = Math.min(Math.round(fps * 0.25), Math.max(2, durationInFrames - 8));
  const highlightEnd = Math.min(
    durationInFrames - 4,
    highlightStart + Math.max(10, Math.round(fps * 0.7)),
  );
  const markerScaleX = interpolate(frame, [highlightStart, highlightEnd], [0, 1], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const rotateDeg = interpolate(enterSpring, [0, 1], [-5.2, -1.2]);
  const translateY = interpolate(enterSpring, [0, 1], [46, 0]);
  const scale =
    interpolate(enterSpring, [0, 1], [0.88, 1]) *
    interpolate(exitProgress, [0, 1], [0.92, 1]);
  const opacity = Math.min(enterSpring, exitProgress);

  const isPortrait = aspectRatio === '9:16';
  const split = splitHeadlineByPhrase(headline, highlightedPhrase);

  const renderHighlightSpan = (text: string) => (
    <span
      style={{
        position: 'relative',
        display: 'inline-block',
        padding: '0 8px',
        zIndex: 1,
      }}
    >
      <span
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: '12%',
          bottom: '6%',
          backgroundColor: highlightColor,
          transform: `scaleX(${markerScaleX.toFixed(4)})`,
          transformOrigin: 'left center',
          borderRadius: 6,
          zIndex: -1,
        }}
      />
      <span style={{ color: '#0C140F' }}>{text}</span>
    </span>
  );

  return (
    <div
      style={{
        transform: `translate3d(0, ${translateY.toFixed(1)}px, 0) rotate(${rotateDeg.toFixed(2)}deg) scale(${scale.toFixed(4)})`,
        opacity,
        width: isPortrait ? 860 : 980,
        backgroundColor: '#FAF5E8',
        backgroundImage:
          'repeating-linear-gradient(0deg, rgba(17, 24, 39, 0.03) 0px, rgba(17, 24, 39, 0.03) 1px, transparent 1px, transparent 22px)',
        border: '2px solid #D5CCB8',
        borderRadius: 18,
        padding: isPortrait ? '30px 36px' : '32px 44px',
        boxShadow:
          '0 26px 60px rgba(0, 0, 0, 0.55), 0 6px 0 rgba(213, 204, 184, 0.7)',
        color: '#111827',
      }}
    >
      {/* Masthead Strip */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '2px solid #1F2937',
          paddingBottom: 12,
          marginBottom: 18,
        }}
      >
        <span
          style={{
            fontFamily: '"Georgia", "Times New Roman", serif',
            fontSize: isPortrait ? 20 : 22,
            fontWeight: 800,
            letterSpacing: '0.16em',
            textTransform: 'uppercase',
            color: '#1F2937',
          }}
        >
          {sourceName || 'CHRONICLE'}
        </span>
        <span
          style={{
            fontFamily: '"Plus Jakarta Sans", monospace',
            fontSize: 16,
            fontWeight: 700,
            backgroundColor: '#0C140F',
            color: '#22C55E',
            padding: '4px 12px',
            borderRadius: 999,
            letterSpacing: '0.08em',
          }}
        >
          EXCERPT
        </span>
      </div>

      {/* Headline with live animated highlighter marker */}
      <div
        style={{
          fontFamily: '"Georgia", "Times New Roman", serif',
          fontSize: isPortrait ? 44 : 48,
          fontWeight: 800,
          lineHeight: 1.24,
          color: '#111827',
        }}
      >
        {split ? (
          <>
            {split.before}
            {renderHighlightSpan(split.match)}
            {split.after}
          </>
        ) : (
          <>
            <div>{headline}</div>
            {highlightedPhrase.trim() ? (
              <div style={{ marginTop: 12 }}>
                {renderHighlightSpan(highlightedPhrase)}
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
};
