import React from 'react';
import { ClipKeyframe, MediaType } from '@studio/shared-types';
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

function inferIsVideoUrl(url: string, declaredType?: MediaType): boolean {
  if (declaredType === 'video') return true;
  return /\.(mp4|webm|mov)(\?|$)/i.test(url);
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

  const dividerSpring = spring({
    frame,
    fps,
    config: {
      damping: 16,
      stiffness: 120,
      mass: 0.8,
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
      if (transitionType === 'slide' || transitionType === 'whip_pan') {
        slideOffsetPct = interpolate(
          frame,
          [0, TRANSITION_FRAMES],
          [transitionType === 'whip_pan' ? 22 : 12, 0],
          {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          },
        );
      } else if (transitionType === 'glitch') {
        slideOffsetPct = frame % 2 === 0 ? 3.2 : -2.6;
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
      if (transitionType === 'glitch') {
        slideOffsetPct = frame % 2 === 0 ? -2.8 : 2.4;
      }
    }
  }

  const layoutMode = scene.layoutMode ?? 'full';
  const isSplit = layoutMode === 'split_vertical' || layoutMode === 'split_horizontal';
  const primaryLabel = scene.splitLabels?.[0]?.trim() || '';
  const secondaryLabel = scene.splitLabels?.[1]?.trim() || '';

  const renderMediaElement = (
    url: string | null | undefined,
    declaredType: MediaType | undefined,
    fallbackText: string,
    applyCameraMotion: boolean,
  ) => {
    if (!url) {
      return (
        <div
          style={{
            width: '100%',
            height: '100%',
            background:
              'radial-gradient(circle at 30% 20%, rgba(34, 197, 94, 0.16), #0C140F 70%)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            color: '#9CA3AF',
            fontSize: isSplit ? 28 : 36,
            fontWeight: 600,
            textAlign: 'center',
            padding: 24,
          }}
        >
          {fallbackText}
        </div>
      );
    }

    const isVideo = inferIsVideoUrl(url, declaredType);
    const imgTransform = applyCameraMotion
      ? `scale(${scale.toFixed(4)}) translate3d(${(translateX + slideOffsetPct).toFixed(2)}%, ${translateY.toFixed(2)}%, 0) rotate(${rotateDeg.toFixed(2)}deg)`
      : `scale(${interpolate(progress, [0, 1], [1.02, 1.08]).toFixed(4)})`;

    if (isVideo) {
      return (
        <OffthreadVideo
          src={url}
          muted={true}
          startFrom={0}
          endAt={durationInFrames}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            transform:
              applyCameraMotion && hasKeyframes
                ? `scale(${scale.toFixed(4)}) translate3d(${(translateX + slideOffsetPct).toFixed(2)}%, ${translateY.toFixed(2)}%, 0)`
                : applyCameraMotion && slideOffsetPct !== 0
                  ? `translateX(${slideOffsetPct.toFixed(2)}%)`
                  : undefined,
            transformOrigin: 'center center',
          }}
        />
      );
    }

    return (
      <Img
        src={url}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          transform: imgTransform,
          transformOrigin: 'center center',
        }}
      />
    );
  };

  const renderCornerLabel = (
    text: string,
    placement: 'primary' | 'secondary',
  ) => {
    if (!text) return null;
    const badgeScale = interpolate(dividerSpring, [0, 1], [0.78, 1]);
    const isPrimary = placement === 'primary';
    return (
      <div
        style={{
          position: 'absolute',
          top: 28,
          left: 28,
          zIndex: 5,
          transform: `scale(${badgeScale.toFixed(4)})`,
          opacity: dividerSpring,
          backgroundColor: isPrimary
            ? 'rgba(12, 20, 15, 0.88)'
            : 'rgba(34, 197, 94, 0.94)',
          color: isPrimary ? '#FFFFFF' : '#0C140F',
          border: isPrimary
            ? '2px solid rgba(34, 197, 94, 0.7)'
            : '2px solid rgba(12, 20, 15, 0.85)',
          borderRadius: 999,
          padding: '10px 24px',
          fontFamily: '"Plus Jakarta Sans", "Inter", sans-serif',
          fontSize: 24,
          fontWeight: 800,
          letterSpacing: '0.06em',
          textTransform: 'uppercase',
          boxShadow: '0 10px 26px rgba(0, 0, 0, 0.45)',
        }}
      >
        {text}
      </div>
    );
  };

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#0C140F',
        overflow: 'hidden',
        opacity: visible ? Math.max(0, Math.min(1, opacity * keyframeOpacity)) : 0,
      }}
    >
      {isSplit ? (
        <AbsoluteFill
          style={{
            display: 'flex',
            flexDirection: layoutMode === 'split_vertical' ? 'column' : 'row',
          }}
        >
          {/* Primary Panel (Top or Left) */}
          <div
            style={{
              position: 'relative',
              flex: 1,
              width: layoutMode === 'split_vertical' ? '100%' : '50%',
              height: layoutMode === 'split_vertical' ? '50%' : '100%',
              overflow: 'hidden',
            }}
          >
            {renderMediaElement(
              scene.mediaUrl,
              scene.mediaType,
              `Scene #${scene.orderIndex} · Primary`,
              true,
            )}
            {renderCornerLabel(primaryLabel, 'primary')}
          </div>

          {/* Secondary Panel (Bottom or Right) */}
          <div
            style={{
              position: 'relative',
              flex: 1,
              width: layoutMode === 'split_vertical' ? '100%' : '50%',
              height: layoutMode === 'split_vertical' ? '50%' : '100%',
              overflow: 'hidden',
            }}
          >
            {renderMediaElement(
              scene.secondaryMediaUrl || scene.mediaUrl,
              scene.secondaryMediaUrl ? undefined : scene.mediaType,
              `Scene #${scene.orderIndex} · Comparison`,
              false,
            )}
            {renderCornerLabel(secondaryLabel, 'secondary')}
          </div>

          {/* Animated Glowing Emerald Divider Line */}
          {layoutMode === 'split_vertical' ? (
            <div
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: '50%',
                height: 6,
                marginTop: -3,
                backgroundColor: '#22C55E',
                boxShadow:
                  '0 0 22px rgba(34, 197, 94, 0.95), 0 0 8px rgba(255, 255, 255, 0.5)',
                transform: `scaleX(${dividerSpring.toFixed(4)})`,
                transformOrigin: 'center center',
                zIndex: 6,
              }}
            />
          ) : (
            <div
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: '50%',
                width: 6,
                marginLeft: -3,
                backgroundColor: '#22C55E',
                boxShadow:
                  '0 0 22px rgba(34, 197, 94, 0.95), 0 0 8px rgba(255, 255, 255, 0.5)',
                transform: `scaleY(${dividerSpring.toFixed(4)})`,
                transformOrigin: 'center center',
                zIndex: 6,
              }}
            />
          )}
        </AbsoluteFill>
      ) : (
        renderMediaElement(
          scene.mediaUrl,
          scene.mediaType,
          `Scene #${scene.orderIndex} · Visual Pending`,
          true,
        )
      )}
    </AbsoluteFill>
  );
};
