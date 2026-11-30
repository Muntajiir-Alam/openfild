import React from 'react';
import { AbsoluteFill, Audio, Img, Sequence, interpolate, useVideoConfig } from 'remotion';
import { CaptionLayer } from './components/CaptionLayer';
import { SceneLayer } from './components/SceneLayer';
import { VideoCompositionProps, calculateSceneTimings } from './types';

export const VideoComposition: React.FC<VideoCompositionProps> = ({
  aspectRatio,
  fps,
  bgmUrl,
  bgmVolume = 0.15,
  captionStyle,
  showCaptions = true,
  showVisuals = true,
  visualEffects,
  brandKit,
  sfxTrack = [],
  scenes,
}) => {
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

  return (
    <AbsoluteFill style={{ backgroundColor: '#0C140F' }}>
      {timings.map(({ scene, fromFrame, durationInFrames: sceneFrames }, idx) => (
        <Sequence
          key={scene.id}
          from={fromFrame}
          durationInFrames={sceneFrames}
        >
          <SceneLayer
            scene={scene}
            isFirst={idx === 0}
            isLast={idx === timings.length - 1}
            visible={showVisuals}
          />
          {showCaptions && (
            <CaptionLayer
              wordTimestamps={scene.wordTimestamps}
              aspectRatio={aspectRatio}
              captionStyle={captionStyle}
              captionTemplate={scene.captionTemplate ?? captionStyle?.captionTemplate ?? null}
              brandKitCaptionTheme={brandKit?.captionTheme}
            />
          )}
          {scene.audioUrl && (scene.audioVolume ?? 1) > 0 && (
            <Audio src={scene.audioUrl} volume={scene.audioVolume ?? 1.0} />
          )}
        </Sequence>
      ))}

      {visualEffects?.vignette && (
        <AbsoluteFill
          style={{
            pointerEvents: 'none',
            background:
              'radial-gradient(circle at center, transparent 52%, rgba(0, 0, 0, 0.55) 100%)',
          }}
        />
      )}

      {visualEffects?.filmGrain && (
        <AbsoluteFill
          style={{
            pointerEvents: 'none',
            opacity: 0.08,
            mixBlendMode: 'overlay',
            backgroundImage:
              'repeating-radial-gradient(circle at 0 0, transparent 0, #000 3px), repeating-linear-gradient(#fff2, #0002)',
          }}
        />
      )}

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
            return interpolate(
              f,
              [fadeStart, durationInFrames],
              [bgmVolume, 0],
              {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
              },
            );
          }}
        />
      )}
    </AbsoluteFill>
  );
};
