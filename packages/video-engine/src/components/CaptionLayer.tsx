import React, { useMemo } from 'react';
import {
  AspectRatio,
  BrandKitCaptionTheme,
  CaptionStyleConfig,
  WordTimestamp,
} from '@studio/shared-types';
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { DEFAULT_CAPTION_STYLE } from '../types';

interface CaptionLayerProps {
  wordTimestamps: WordTimestamp[];
  aspectRatio: AspectRatio;
  captionStyle?: CaptionStyleConfig;
  brandKitCaptionTheme?: BrandKitCaptionTheme;
}

interface WordChunk {
  words: WordTimestamp[];
  startMs: number;
  endMs: number;
}

function groupWordsIntoChunks(words: WordTimestamp[], maxWordsPerChunk = 3): WordChunk[] {
  if (!words || words.length === 0) return [];

  const chunks: WordChunk[] = [];
  let buffer: WordTimestamp[] = [];

  for (const word of words) {
    buffer.push(word);
    const endsSentence = /[.!?।,]$/.test(word.word);
    if (buffer.length >= maxWordsPerChunk || (endsSentence && buffer.length >= 2)) {
      chunks.push({
        words: buffer,
        startMs: buffer[0]!.startMs,
        endMs: buffer[buffer.length - 1]!.endMs,
      });
      buffer = [];
    }
  }

  if (buffer.length > 0) {
    chunks.push({
      words: buffer,
      startMs: buffer[0]!.startMs,
      endMs: buffer[buffer.length - 1]!.endMs,
    });
  }

  return chunks;
}

export const CaptionLayer: React.FC<CaptionLayerProps> = ({
  wordTimestamps,
  aspectRatio,
  captionStyle = DEFAULT_CAPTION_STYLE,
  brandKitCaptionTheme,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const wordsPerChunk = captionStyle.wordsPerChunk || 3;
  const chunks = useMemo(
    () => groupWordsIntoChunks(wordTimestamps, wordsPerChunk),
    [wordTimestamps, wordsPerChunk],
  );
  const currentTimeMs = (frame / fps) * 1000;

  const activeChunk = useMemo(() => {
    if (chunks.length === 0) return null;

    const exact = chunks.find(
      (chunk) => currentTimeMs >= chunk.startMs && currentTimeMs <= chunk.endMs + 120,
    );
    if (exact) return exact;

    let latestPast: WordChunk | null = null;
    for (const chunk of chunks) {
      if (currentTimeMs >= chunk.startMs) {
        latestPast = chunk;
      } else {
        break;
      }
    }
    return latestPast;
  }, [chunks, currentTimeMs]);

  if (!activeChunk) return null;

  const isPortrait = aspectRatio === '9:16';
  const position = captionStyle.position || 'bottom';
  const justifyContent =
    position === 'top' ? 'flex-start' : position === 'center' ? 'center' : 'flex-end';
  const paddingTop = position === 'top' ? (isPortrait ? '14%' : '8%') : undefined;
  const paddingBottom = position === 'bottom' ? (isPortrait ? '22%' : '9%') : undefined;

  return (
    <AbsoluteFill
      style={{
        pointerEvents: 'none',
        justifyContent,
        alignItems: 'center',
        paddingTop,
        paddingBottom,
        paddingLeft: '7%',
        paddingRight: '7%',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          alignItems: 'center',
          gap: isPortrait ? '14px' : '18px',
          textAlign: 'center',
          maxWidth: '92%',
        }}
      >
        {activeChunk.words.map((item, idx) => {
          const isSpoken =
            currentTimeMs >= item.startMs && currentTimeMs <= item.endMs + 40;

          const wordElapsedMs = Math.max(0, currentTimeMs - item.startMs);
          const popScale = isSpoken
            ? interpolate(wordElapsedMs, [0, 80], [1.0, 1.12], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
              })
            : 1.0;

          const resolvedFont =
            captionStyle.font && captionStyle.font !== DEFAULT_CAPTION_STYLE.font
              ? captionStyle.font
              : brandKitCaptionTheme?.fontFamily || DEFAULT_CAPTION_STYLE.font;
          const resolvedHighlight =
            captionStyle.highlightColor &&
            captionStyle.highlightColor !== DEFAULT_CAPTION_STYLE.highlightColor
              ? captionStyle.highlightColor
              : brandKitCaptionTheme?.highlightColor ||
                captionStyle.highlightColor ||
                '#FACC15';
          const resolvedPrimary = brandKitCaptionTheme?.primaryColor || '#FFFFFF';
          const resolvedStroke = brandKitCaptionTheme?.strokeColor || '#000000';

          return (
            <span
              key={`${item.word}-${item.startMs}-${idx}`}
              style={{
                display: 'inline-block',
                fontFamily: resolvedFont,
                fontWeight: 900,
                fontSize: isPortrait ? 60 : 54,
                lineHeight: 1.15,
                letterSpacing: '0.01em',
                color: isSpoken ? resolvedHighlight : resolvedPrimary,
                transform: `scale(${popScale.toFixed(3)})`,
                WebkitTextStroke: `3px ${resolvedStroke}`,
                paintOrder: 'stroke fill',
                textShadow:
                  '0 4px 10px rgba(0, 0, 0, 0.95), 0 0 18px rgba(0, 0, 0, 0.75)',
              }}
            >
              {item.word}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
