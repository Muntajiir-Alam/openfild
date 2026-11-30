import React, { useMemo } from 'react';
import {
  AspectRatio,
  BrandKitCaptionTheme,
  CaptionStyleConfig,
  CaptionTemplateId,
  WordTimestamp,
} from '@studio/shared-types';
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { getCaptionTemplatePreset } from '../CaptionTemplates';
import { DEFAULT_CAPTION_STYLE } from '../types';

interface CaptionLayerProps {
  wordTimestamps: WordTimestamp[];
  aspectRatio: AspectRatio;
  captionStyle?: CaptionStyleConfig;
  captionTemplate?: CaptionTemplateId | null;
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
  captionTemplate,
  brandKitCaptionTheme,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const templateId = captionTemplate ?? captionStyle.captionTemplate ?? 'HORMOZI';
  const preset = getCaptionTemplatePreset(templateId);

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
          backgroundColor: preset.containerBg,
          padding: preset.containerPadding,
          borderRadius: preset.containerRadius,
          backdropFilter: preset.containerBg ? 'blur(8px)' : undefined,
        }}
      >
        {activeChunk.words.map((item, idx) => {
          const isSpoken =
            currentTimeMs >= item.startMs && currentTimeMs <= item.endMs + 40;

          const wordElapsedMs = Math.max(0, currentTimeMs - item.startMs);
          const popScale = isSpoken
            ? interpolate(wordElapsedMs, [0, 80], [1.0, preset.activeScale], {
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
                preset.defaultHighlightColor ||
                captionStyle.highlightColor;
          const resolvedPrimary =
            captionStyle.primaryColor ||
            brandKitCaptionTheme?.primaryColor ||
            preset.restingColor;
          const resolvedStroke =
            preset.strokeWidth > 0
              ? brandKitCaptionTheme?.strokeColor || preset.strokeColor
              : 'transparent';

          return (
            <span
              key={`${item.word}-${item.startMs}-${idx}`}
              style={{
                display: 'inline-block',
                fontFamily: resolvedFont,
                fontWeight: preset.fontWeight,
                fontSize: isPortrait ? 58 : 52,
                lineHeight: 1.15,
                letterSpacing: '0.01em',
                textTransform: preset.uppercase ? 'uppercase' : 'none',
                color: isSpoken
                  ? preset.activeWordBg
                    ? (preset.activeWordTextColor ?? '#0C140F')
                    : resolvedHighlight
                  : resolvedPrimary,
                backgroundColor:
                  isSpoken && preset.activeWordBg ? resolvedHighlight : undefined,
                padding: preset.activeWordBg ? '2px 10px' : undefined,
                borderRadius: preset.activeWordBg ? 10 : undefined,
                transform: `scale(${popScale.toFixed(3)})`,
                WebkitTextStroke:
                  preset.strokeWidth > 0
                    ? `${preset.strokeWidth}px ${resolvedStroke}`
                    : undefined,
                paintOrder: preset.strokeWidth > 0 ? 'stroke fill' : undefined,
                textShadow: preset.textShadow,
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
