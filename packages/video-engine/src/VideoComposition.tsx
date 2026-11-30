import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Img,
  Sequence,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { CaptionLayer } from './components/CaptionLayer';
import { CutoutLayer } from './components/CutoutLayer';
import { SceneLayer } from './components/SceneLayer';
import { TransitionLayer } from './components/TransitionLayer';
import { VideoCompositionProps, calculateSceneTimings } from './types';
import { WidgetLayer } from './widgets/WidgetLayer';

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => `${c}${c}`)
          .join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    return `rgba(0, 0, 0, ${alpha.toFixed(3)})`;
  }
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
}

export const VideoComposition: React.FC<VideoCompositionProps> = ({
  aspectRatio,
  fps,
  bgmUrl,
  bgmVolume = 0.15,
  captionStyle,
  showCaptions = true,
  showVisuals = true,
  showWidgets = true,
  visualEffects,
  projectVibe,
  brandKit,
  sfxTrack = [],
  widgetTrack = [],
  popSfxUrl,
  scenes,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const { timings } = calculateSceneTimings(scenes, fps);

  const logoPositionStyle: React.CSSProperties = (() => {
    const pos = brandKit?.logoPosition ?? 'top-right';
    switch (pos) {
      case 'top-left':
        return { top: '4.5%', left: '5%' };
      case 'bottom-left':
        return { bottom: '5.5%', left: '5%' };
      case 'bottom-right':
        return { bottom: '5.5%', right: '5%' };
      case 'top-right':
      default:
        return { top: '4.5%', right: '5%' };
    }
  })();

  const activeOverlay =
    projectVibe?.overlay ?? (visualEffects?.filmGrain ? 'film_grain' : 'none');
  const vignetteIntensity =
    projectVibe?.vignetteIntensity ?? (visualEffects?.vignette ? 0.55 : 0);
  const vignetteColor = projectVibe?.vignetteColor ?? '#000000';

  const mergedCaptionStyle = captionStyle
    ? {
        ...captionStyle,
        primaryColor: captionStyle.primaryColor ?? projectVibe?.primaryTextColor,
      }
    : undefined;

  // Deterministic frame-accurate overlay motion values
  const grainOffsetX = ((frame * 17) % 19) - 9;
  const grainOffsetY = ((frame * 29) % 19) - 9;
  const leakPulse = 0.14 + 0.08 * Math.sin((frame / Math.max(fps, 1)) * 1.4);
  const glitchPulse = frame % 23 < 2 ? 0.14 : 0;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#0C140F',
        filter: projectVibe?.cssFilter || undefined,
      }}
    >
      {timings.map(({ scene, fromFrame, durationInFrames: sceneFrames }, idx) => (
        <Sequence key={scene.id} from={fromFrame} durationInFrames={sceneFrames}>
          <SceneLayer
            scene={scene}
            isFirst={idx === 0}
            isLast={idx === timings.length - 1}
            visible={showVisuals}
          />
          <CutoutLayer
            cutout={scene.foregroundCutout}
            cameraMotion={scene.cameraMotion}
            visible={showVisuals}
          />
          <TransitionLayer
            transition={scene.transition ?? 'crossfade'}
            isFirst={idx === 0}
          />
          {showCaptions && (
            <CaptionLayer
              wordTimestamps={scene.wordTimestamps}
              aspectRatio={aspectRatio}
              captionStyle={mergedCaptionStyle}
              captionTemplate={
                scene.captionTemplate ?? captionStyle?.captionTemplate ?? null
              }
              brandKitCaptionTheme={brandKit?.captionTheme}
            />
          )}
          {scene.audioUrl && (scene.audioVolume ?? 1) > 0 && (
            <Audio src={scene.audioUrl} volume={scene.audioVolume ?? 1.0} />
          )}
        </Sequence>
      ))}

      {vignetteIntensity > 0 && (
        <AbsoluteFill
          style={{
            pointerEvents: 'none',
            background: `radial-gradient(circle at center, transparent 48%, ${hexToRgba(
              vignetteColor,
              Math.min(0.85, Math.max(0, vignetteIntensity)),
            )} 100%)`,
          }}
        />
      )}

      {(activeOverlay === 'film_grain' || visualEffects?.filmGrain) && (
        <AbsoluteFill
          style={{
            pointerEvents: 'none',
            opacity: 0.09,
            mixBlendMode: 'overlay',
            transform: `translate3d(${grainOffsetX}px, ${grainOffsetY}px, 0) scale(1.04)`,
            backgroundImage:
              'repeating-radial-gradient(circle at 0 0, transparent 0, #000 3px), repeating-linear-gradient(#fff3, #0003)',
          }}
        />
      )}

      {activeOverlay === 'dust' && (
        <AbsoluteFill
          style={{
            pointerEvents: 'none',
            opacity: 0.16,
            mixBlendMode: 'screen',
            transform: `translate3d(${grainOffsetX * 1.4}px, ${grainOffsetY * 1.1}px, 0)`,
            backgroundImage:
              'radial-gradient(1.5px 1.5px at 22% 31%, rgba(250, 240, 210, 0.8), transparent), radial-gradient(2px 2px at 74% 66%, rgba(250, 240, 210, 0.7), transparent), radial-gradient(1.5px 1.5px at 45% 82%, rgba(250, 240, 210, 0.6), transparent)',
          }}
        />
      )}

      {activeOverlay === 'light_leak' && (
        <AbsoluteFill
          style={{
            pointerEvents: 'none',
            opacity: leakPulse,
            mixBlendMode: 'screen',
            background:
              'radial-gradient(circle at 86% 14%, rgba(251, 191, 36, 0.75), transparent 46%), radial-gradient(circle at 12% 85%, rgba(245, 158, 11, 0.45), transparent 40%)',
          }}
        />
      )}

      {activeOverlay === 'glitch' && glitchPulse > 0 && (
        <AbsoluteFill
          style={{
            pointerEvents: 'none',
            opacity: glitchPulse,
            mixBlendMode: 'screen',
            background:
              'repeating-linear-gradient(0deg, rgba(6, 182, 212, 0.45) 0px, rgba(6, 182, 212, 0.45) 3px, transparent 3px, transparent 14px)',
          }}
        />
      )}

      <WidgetLayer
        widgets={widgetTrack}
        aspectRatio={aspectRatio}
        fps={fps}
        visible={showWidgets}
        popSfxUrl={popSfxUrl}
      />

      {brandKit?.logoUrl && (
        <Img
          src={brandKit.logoUrl}
          style={{
            position: 'absolute',
            ...logoPositionStyle,
            maxWidth: aspectRatio === '9:16' ? '18%' : '11%',
            maxHeight: aspectRatio === '9:16' ? '9%' : '12%',
            objectFit: 'contain',
            opacity: brandKit.logoOpacity ?? 0.75,
            pointerEvents: 'none',
          }}
        />
      )}

      {sfxTrack.map((sfx) => (
        <Sequence
          key={sfx.id}
          from={Math.max(0, Math.min(sfx.frame, Math.max(0, durationInFrames - 15)))}
          durationInFrames={Math.max(fps, 30)}
        >
          {sfx.src && sfx.volume > 0 && <Audio src={sfx.src} volume={sfx.volume} />}
        </Sequence>
      ))}

      {bgmUrl && bgmVolume > 0 && (
        <Audio
          src={bgmUrl}
          loop
          volume={(f) => {
            const fadeStart = Math.max(0, durationInFrames - fps);
            return interpolate(f, [fadeStart, durationInFrames], [bgmVolume, 0], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            });
          }}
        />
      )}
    </AbsoluteFill>
  );
};
