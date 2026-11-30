import {
  SFX_TYPES,
  SfxType,
  SocialNewsVariant,
  WidgetClip,
  WidgetPosition,
} from '@studio/shared-types';
import {
  BellRing,
  Hash,
  Newspaper,
  Plus,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/store';
import { addSfxClip, addWidgetClip } from './timelineSlice';

interface AssetPackDrawerProps {
  onWidgetAdded?: () => void;
}

interface WidgetPresetCard {
  id: string;
  badge: string;
  title: string;
  description: string;
  icon: typeof Hash;
  defaultDurationSec: number;
  buildWidget: (
    startFrame: number,
    fps: number,
    sceneId?: string,
  ) => Omit<WidgetClip, 'id'>;
}

const WIDGET_PRESETS: WidgetPresetCard[] = [
  {
    id: 'counter_revenue',
    badge: 'Metric Roll',
    title: 'Animated Counter',
    description: 'Spring-animated number roll inside an emerald dark glass pill.',
    icon: Hash,
    defaultDurationSec: 3,
    buildWidget: (startFrame, fps, sceneId) => ({
      type: 'ANIMATED_COUNTER',
      startFrame,
      durationInFrames: Math.round(fps * 3),
      position: 'center' as WidgetPosition,
      sceneId,
      props: {
        startValue: 0,
        endValue: 500,
        prefix: '₹',
        suffix: 'Cr',
        label: 'Market Valuation',
        accentColor: '#22C55E',
      },
    }),
  },
  {
    id: 'counter_year',
    badge: 'Timeline Roll',
    title: 'Year Jump Counter',
    description: 'Smoothly count years (e.g., 1947 → 2026) at the current playhead.',
    icon: Hash,
    defaultDurationSec: 2.5,
    buildWidget: (startFrame, fps, sceneId) => ({
      type: 'ANIMATED_COUNTER',
      startFrame,
      durationInFrames: Math.round(fps * 2.5),
      position: 'top' as WidgetPosition,
      sceneId,
      props: {
        startValue: 1947,
        endValue: 2026,
        prefix: '',
        suffix: '',
        label: 'Era Shift',
        accentColor: '#FACC15',
      },
    }),
  },
  {
    id: 'newspaper_clipping',
    badge: 'Newsprint',
    title: 'Newspaper Highlight',
    description: 'Tilted newsprint cutout with animated real-time marker highlight.',
    icon: Newspaper,
    defaultDurationSec: 3.5,
    buildWidget: (startFrame, fps, sceneId) => ({
      type: 'NEWSPAPER_HIGHLIGHT',
      startFrame,
      durationInFrames: Math.round(fps * 3.5),
      position: 'center' as WidgetPosition,
      sceneId,
      props: {
        headline: 'First Steam Engine Transforms Global Trade Routes',
        highlightedPhrase: 'First Steam Engine',
        sourceName: 'THE DAILY ARCHIVE',
        highlightColor: '#FACC15',
      },
    }),
  },
  {
    id: 'social_breaking',
    badge: 'Overlay Card',
    title: 'Breaking News Popup',
    description: 'Safe-zone slide-in breaking alert card with optional pop SFX.',
    icon: BellRing,
    defaultDurationSec: 3,
    buildWidget: (startFrame, fps, sceneId) => ({
      type: 'SOCIAL_NEWS_POPUP',
      startFrame,
      durationInFrames: Math.round(fps * 3),
      position: 'top' as WidgetPosition,
      sceneId,
      props: {
        variant: 'breaking_news' as SocialNewsVariant,
        title: 'Major Turning Point',
        body: 'New archival data confirms output surged 10x in under 24 months.',
        handle: '@openfild',
        accentColor: '#22C55E',
        triggerPopSfx: true,
      },
    }),
  },
  {
    id: 'social_tweet',
    badge: 'Creator Quote',
    title: 'Social / Tweet Card',
    description: 'Crisp verified social post slide-in for hooks and commentary.',
    icon: Sparkles,
    defaultDurationSec: 3,
    buildWidget: (startFrame, fps, sceneId) => ({
      type: 'SOCIAL_NEWS_POPUP',
      startFrame,
      durationInFrames: Math.round(fps * 3),
      position: 'top' as WidgetPosition,
      sceneId,
      props: {
        variant: 'tweet' as SocialNewsVariant,
        title: 'StudioFlow Research',
        handle: '@studioflow',
        body: 'Most creators overlook pacing in the first 3 seconds. Motion graphics fix retention.',
        accentColor: '#22C55E',
        triggerPopSfx: true,
      },
    }),
  },
];

export function AssetPackDrawer({ onWidgetAdded }: AssetPackDrawerProps) {
  const dispatch = useAppDispatch();
  const present = useAppSelector((state) => state.timeline.present);
  const currentFrame = useAppSelector((state) => state.timeline.currentFrame);
  const [subTab, setSubTab] = useState<'widgets' | 'sfx'>('widgets');

  if (!present) return null;

  const fps = present.fps || 30;
  const activeScene = present.visualTrack.find(
    (v) =>
      currentFrame >= v.startFrame &&
      currentFrame < v.startFrame + v.durationInFrames,
  );

  const handleDropWidget = (preset: WidgetPresetCard) => {
    const widget = preset.buildWidget(currentFrame, fps, activeScene?.sceneId);
    dispatch(addWidgetClip({ widget, selectOnAdd: true }));
    onWidgetAdded?.();
  };

  const handleDropSfx = (sfxType: SfxType) => {
    dispatch(
      addSfxClip({
        sfxType,
        frame: currentFrame,
        sceneId: activeScene?.sceneId,
      }),
    );
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Drawer Sub-Tabs: Widgets | Audio SFX */}
      <div className="flex items-center gap-1.5 border-b border-[#E6EBE8] px-4 py-2.5">
        <button
          type="button"
          onClick={() => setSubTab('widgets')}
          className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
            subTab === 'widgets'
              ? 'bg-[#0C140F] text-[#22C55E]'
              : 'bg-[#F5F7F6] text-[#6B7280] hover:text-[#111827]'
          }`}
        >
          Widgets ({WIDGET_PRESETS.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('sfx')}
          className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
            subTab === 'sfx'
              ? 'bg-[#0C140F] text-[#22C55E]'
              : 'bg-[#F5F7F6] text-[#6B7280] hover:text-[#111827]'
          }`}
        >
          SFX Pack
        </button>
        <span className="ml-auto font-mono text-[10px] text-[#6B7280]">
          @ {(currentFrame / fps).toFixed(1)}s
        </span>
      </div>

      <div className="flex-1 space-y-2.5 overflow-y-auto p-4 text-xs">
        {subTab === 'widgets' ? (
          <>
            <p className="text-[11px] text-[#6B7280]">
              Drop a 60fps spring-animated widget at the current playhead, then customize it live in{' '}
              <span className="font-semibold text-[#111827]">Clip Inspector</span>.
            </p>
            {WIDGET_PRESETS.map((preset) => {
              const Icon = preset.icon;
              return (
                <div
                  key={preset.id}
                  className="rounded-2xl border border-[#E6EBE8] bg-[#F5F7F6] p-3 transition hover:border-[#22C55E]/50"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0C140F] text-[#22C55E]">
                        <Icon className="h-4 w-4" />
                      </span>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-[#111827]">
                            {preset.title}
                          </span>
                          <span className="rounded-full bg-[#DCEADF] px-2 py-0.5 text-[9px] font-bold text-[#15803D]">
                            {preset.badge}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] leading-snug text-[#6B7280]">
                          {preset.description}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between">
                    <span className="font-mono text-[10px] text-[#6B7280]">
                      Duration: {preset.defaultDurationSec}s
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDropWidget(preset)}
                      className="inline-flex items-center gap-1 rounded-full bg-[#0C140F] px-3 py-1 text-[11px] font-semibold text-white transition hover:bg-[#1C2A21]"
                    >
                      <Plus className="h-3 w-3 text-[#22C55E]" />
                      Drop @ Playhead
                    </button>
                  </div>
                </div>
              );
            })}
          </>
        ) : (
          <div className="space-y-2.5">
            <p className="text-[11px] text-[#6B7280]">
              Insert frame-accurate audio transitions at the playhead:
            </p>
            {SFX_TYPES.map((sfx) => (
              <div
                key={sfx}
                className="flex items-center justify-between rounded-2xl border border-[#E6EBE8] bg-[#F5F7F6] px-3.5 py-2.5"
              >
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0C140F] text-[#22C55E]">
                    <Volume2 className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="font-semibold capitalize text-[#111827]">{sfx} SFX</p>
                    <p className="text-[10px] text-[#6B7280]">Zero-cost WAV transition</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDropSfx(sfx)}
                  className="inline-flex items-center gap-1 rounded-full bg-[#22C55E] px-3 py-1 text-[11px] font-bold text-[#0C140F] hover:bg-emerald-400"
                >
                  <Plus className="h-3 w-3" />
                  Add
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
