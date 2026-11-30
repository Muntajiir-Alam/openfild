import React from 'react';
import { AspectRatio, WidgetPosition } from '@studio/shared-types';
import { AbsoluteFill, Audio, Sequence } from 'remotion';
import { VideoWidgetInput } from '../types';
import { AnimatedCounterWidget } from './AnimatedCounterWidget';
import { NewspaperHighlightWidget } from './NewspaperHighlightWidget';
import { SocialNewsPopupWidget } from './SocialNewsPopupWidget';

interface WidgetLayerProps {
  widgets: VideoWidgetInput[];
  aspectRatio: AspectRatio;
  fps: number;
  visible?: boolean;
  popSfxUrl?: string;
}

function getSafeZonePositionStyle(
  position: WidgetPosition,
  aspectRatio: AspectRatio,
): React.CSSProperties {
  const isPortrait = aspectRatio === '9:16';
  switch (position) {
    case 'top':
      return {
        justifyContent: 'flex-start',
        paddingTop: isPortrait ? 190 : 90,
      };
    case 'bottom':
      return {
        justifyContent: 'flex-end',
        paddingBottom: isPortrait ? 390 : 140,
      };
    case 'center':
    default:
      return {
        justifyContent: 'center',
      };
  }
}

export const WidgetLayer: React.FC<WidgetLayerProps> = ({
  widgets,
  aspectRatio,
  fps,
  visible = true,
  popSfxUrl,
}) => {
  if (!visible || widgets.length === 0) {
    return null;
  }

  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {widgets.map((widget) => {
        const fromFrame = Math.max(0, Math.round(widget.startFrame));
        const duration = Math.max(Math.round(fps * 0.5), Math.round(widget.durationInFrames));
        const posStyle = getSafeZonePositionStyle(widget.position ?? 'center', aspectRatio);

        return (
          <Sequence key={widget.id} from={fromFrame} durationInFrames={duration}>
            <AbsoluteFill
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                paddingLeft: 48,
                paddingRight: 48,
                ...posStyle,
              }}
            >
              {widget.type === 'ANIMATED_COUNTER' && (
                <AnimatedCounterWidget
                  {...widget.props}
                  aspectRatio={aspectRatio}
                  position={widget.position}
                />
              )}
              {widget.type === 'NEWSPAPER_HIGHLIGHT' && (
                <NewspaperHighlightWidget
                  {...widget.props}
                  aspectRatio={aspectRatio}
                />
              )}
              {widget.type === 'SOCIAL_NEWS_POPUP' && (
                <>
                  <SocialNewsPopupWidget
                    {...widget.props}
                    aspectRatio={aspectRatio}
                    position={widget.position}
                  />
                  {popSfxUrl && widget.props.triggerPopSfx !== false && (
                    <Audio src={popSfxUrl} volume={0.45} />
                  )}
                </>
              )}
            </AbsoluteFill>
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
