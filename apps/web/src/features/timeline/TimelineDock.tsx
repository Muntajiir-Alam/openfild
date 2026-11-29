import {
  SFX_TYPES,
  SceneDTO,
  SfxType,
  TimelineTrackKey,
} from '@studio/shared-types';
import {
  AlertCircle,
  Captions,
  Film,
  Lock,
  Mic,
  Music,
  Plus,
  RefreshCw,
  Sparkles,
  Unlock,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
} from 'lucide-react';
import { MouseEvent as ReactMouseEvent, useMemo, useRef, useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/store';
import { useRegenerateSceneVisualMutation } from '@/features/scenes/scenesApi';
import {
  addSfxClip,
  removeSfxClip,
  reorderVisualClips,
  setSelectedClipId,
  setZoomLevel,
  toggleTrackLock,
  toggleTrackMute,
  trimVisualClip,
} from './timelineSlice';

interface TimelineDockProps {
  onSeekFrame: (frame: number) => void;
  scenes?: SceneDTO[];
  projectId?: string;
}

const TRACK_META: Array<{
  key: TimelineTrackKey;
  label: string;
  icon: typeof Captions;
}> = [
  { key: 'captions', label: 'Captions', icon: Captions },
  { key: 'visuals', label: 'Visuals', icon: Film },
  { key: 'voiceover', label: 'Voiceover', icon: Mic },
  { key: 'sfx', label: 'SFX', icon: Sparkles },
  { key: 'bgm', label: 'BGM', icon: Music },
];

export function TimelineDock({ onSeekFrame, scenes = [], projectId }: TimelineDockProps) {
  const dispatch = useAppDispatch();
  const present = useAppSelector((state) => state.timeline.present);
  const currentFrame = useAppSelector((state) => state.timeline.currentFrame);
  const zoomLevel = useAppSelector((state) => state.timeline.zoomLevel);
  const selectedClipId = useAppSelector((state) => state.timeline.selectedClipId);
  const [regenerateVisual] = useRegenerateSceneVisualMutation();

  const sceneStatusById = useMemo(
    () => new Map(scenes.map((s) => [s.id, s.status])),
    [scenes],
  );

  const lanesRef = useRef<HTMLDivElement>(null);
  const [draggedSceneId, setDraggedSceneId] = useState<string | null>(null);
  const [sfxPickerType, setSfxPickerType] = useState<SfxType>('whoosh');

  const fps = present?.fps || 30;
  const pxPerFrame = zoomLevel / fps;
  const totalFrames = present?.totalDurationInFrames ?? fps;
  const trackWidthPx = Math.max(680, Math.ceil(totalFrames * pxPerFrame) + 64);

  const rulerTicks = useMemo(() => {
    const totalSec = Math.ceil(totalFrames / fps);
    const ticks: number[] = [];
    for (let s = 0; s <= totalSec; s++) {
      ticks.push(s);
    }
    return ticks;
  }, [totalFrames, fps]);

  if (!present) return null;

  const clientXToFrame = (clientX: number): number => {
    const el = lanesRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const x = clientX - rect.left + el.scrollLeft;
    return Math.max(0, Math.min(totalFrames - 1, Math.round(x / pxPerFrame)));
  };

  const handleRulerMouseDown = (e: ReactMouseEvent<HTMLDivElement>) => {
    onSeekFrame(clientXToFrame(e.clientX));
    const onMove = (ev: MouseEvent) => {
      onSeekFrame(clientXToFrame(ev.clientX));
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const startEdgeTrim = (
    e: ReactMouseEvent<HTMLDivElement>,
    sceneId: string,
    initialDurationFrames: number,
  ) => {
    e.stopPropagation();
    e.preventDefault();
    if (present.trackControls.visuals.locked) return;

    const startX = e.clientX;
    let latestFrames = initialDurationFrames;

    const onMove = (ev: MouseEvent) => {
      const deltaPx = ev.clientX - startX;
      const deltaFrames = Math.round(deltaPx / pxPerFrame);
      latestFrames = Math.max(fps, initialDurationFrames + deltaFrames);
      dispatch(trimVisualClip({ sceneId, durationInFrames: latestFrames }));
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const playheadLeftPx = Math.round(currentFrame * pxPerFrame);

  return (
    <div className="rounded-2xl border border-white/10 bg-[#0C140F] text-white shadow-xl overflow-hidden">
      {/* Top Timeline Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#121C16] px-4 py-2.5">
        <div className="flex items-center gap-3">
          <span className="text-xs font-semibold tracking-tight text-white">
            Multi-Track Timeline
          </span>
          <span className="rounded-full bg-[#22C55E]/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#22C55E]">
            {present.visualTrack.length} Clips · {(totalFrames / fps).toFixed(1)}s
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Quick SFX Adder */}
          <div className="flex items-center gap-1.5 rounded-full border border-white/10 bg-[#0C140F] px-2 py-1">
            <select
              value={sfxPickerType}
              onChange={(e) => setSfxPickerType(e.target.value as SfxType)}
              aria-label="SFX type"
              className="bg-transparent text-[11px] font-medium text-white focus:outline-none"
            >
              {SFX_TYPES.map((t) => (
                <option key={t} value={t} className="bg-[#0C140F]">
                  {t}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                const activeScene = present.visualTrack.find(
                  (v) =>
                    currentFrame >= v.startFrame &&
                    currentFrame < v.startFrame + v.durationInFrames,
                );
                dispatch(
                  addSfxClip({
                    sfxType: sfxPickerType,
                    frame: currentFrame,
                    sceneId: activeScene?.sceneId,
                  }),
                );
              }}
              className="inline-flex items-center gap-1 rounded-full bg-[#22C55E] px-2.5 py-0.5 text-[10px] font-bold text-[#0C140F] hover:bg-emerald-400"
            >
              <Plus className="h-3 w-3" />
              SFX @ Playhead
            </button>
          </div>

          {/* Zoom Slider */}
          <div className="flex items-center gap-2 text-gray-400">
            <ZoomIn className="h-3.5 w-3.5 text-[#22C55E]" />
            <input
              type="range"
              min={30}
              max={150}
              step={6}
              value={zoomLevel}
              onChange={(e) => dispatch(setZoomLevel(Number(e.target.value)))}
              aria-label="Timeline zoom"
              className="w-24 accent-[#22C55E]"
            />
          </div>
        </div>
      </div>

      {/* Main Scrollable Track Grid */}
      <div className="flex">
        {/* Fixed Left Track Header Column */}
        <div className="w-36 shrink-0 border-r border-white/10 bg-[#0D1710] select-none">
          <div className="flex h-7 items-center border-b border-white/10 px-3 text-[10px] font-semibold uppercase tracking-wider text-gray-500">
            Tracks
          </div>
          {TRACK_META.map((track) => {
            const Icon = track.icon;
            const ctrl = present.trackControls[track.key];
            return (
              <div
                key={track.key}
                className="flex h-12 items-center justify-between border-b border-white/5 px-3"
              >
                <span className="flex items-center gap-1.5 text-[11px] font-medium text-gray-200">
                  <Icon className="h-3.5 w-3.5 text-[#22C55E]" />
                  {track.label}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    title={ctrl.muted ? 'Unmute track' : 'Mute track'}
                    onClick={() => dispatch(toggleTrackMute(track.key))}
                    className={`rounded p-1 transition ${
                      ctrl.muted
                        ? 'bg-[#EF4444]/20 text-[#EF4444]'
                        : 'text-gray-400 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {ctrl.muted ? (
                      <VolumeX className="h-3 w-3" />
                    ) : (
                      <Volume2 className="h-3 w-3" />
                    )}
                  </button>
                  <button
                    type="button"
                    title={ctrl.locked ? 'Unlock track' : 'Lock track'}
                    onClick={() => dispatch(toggleTrackLock(track.key))}
                    className={`rounded p-1 transition ${
                      ctrl.locked
                        ? 'bg-[#FEF3C7]/20 text-[#FEF3C7]'
                        : 'text-gray-400 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {ctrl.locked ? (
                      <Lock className="h-3 w-3" />
                    ) : (
                      <Unlock className="h-3 w-3" />
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Scrollable Lanes */}
        <div
          ref={lanesRef}
          className="relative flex-1 overflow-x-auto bg-[#0C140F] select-none"
        >
          <div style={{ width: `${trackWidthPx}px` }} className="relative">
            {/* Time Ruler */}
            <div
              onMouseDown={handleRulerMouseDown}
              className="relative h-7 cursor-pointer border-b border-white/10 bg-[#121C16]"
            >
              {rulerTicks.map((sec) => (
                <div
                  key={sec}
                  style={{ left: `${Math.round(sec * zoomLevel)}px` }}
                  className="absolute top-0 flex h-full flex-col justify-between border-l border-white/15 pl-1"
                >
                  <span className="font-mono text-[10px] text-gray-400">{sec}s</span>
                </div>
              ))}
            </div>

            {/* Track 1: Captions */}
            <div className="relative h-12 border-b border-white/5 bg-[#0C140F]">
              {present.captionTrack.segments.map((seg, idx) => {
                const left = Math.round(seg.startFrame * pxPerFrame);
                const width = Math.max(28, Math.round(seg.durationInFrames * pxPerFrame) - 3);
                const isSelected = selectedClipId === seg.sceneId;

                return (
                  <button
                    key={seg.id}
                    type="button"
                    onClick={() => {
                      dispatch(setSelectedClipId(seg.sceneId));
                      onSeekFrame(seg.startFrame);
                    }}
                    style={{ left: `${left}px`, width: `${width}px` }}
                    className={`absolute top-2 flex h-8 items-center gap-1.5 overflow-hidden rounded-full px-2.5 text-left text-[11px] font-semibold transition ${
                      present.trackControls.captions.muted
                        ? 'bg-gray-800 text-gray-500 opacity-50'
                        : isSelected
                          ? 'bg-[#22C55E] text-[#0C140F] ring-2 ring-white'
                          : 'bg-[#FEF3C7] text-[#92400E] hover:brightness-95'
                    }`}
                  >
                    <span className="shrink-0 font-bold">#{idx + 1}</span>
                    <span className="truncate">{seg.text || 'Captions'}</span>
                  </button>
                );
              })}
            </div>

            {/* Track 2: Visuals (Filmstrip + Drag Reorder + Edge Trim) */}
            <div className="relative h-12 border-b border-white/5 bg-[#0E1812]">
              {present.visualTrack.map((clip) => {
                const left = Math.round(clip.startFrame * pxPerFrame);
                const width = Math.max(36, Math.round(clip.durationInFrames * pxPerFrame) - 3);
                const isSelected = selectedClipId === clip.sceneId;
                const isFailed = sceneStatusById.get(clip.sceneId) === 'FAILED';

                return (
                  <div
                    key={clip.id}
                    draggable={!present.trackControls.visuals.locked}
                    onDragStart={() => setDraggedSceneId(clip.sceneId)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (draggedSceneId && draggedSceneId !== clip.sceneId) {
                        dispatch(
                          reorderVisualClips({
                            fromSceneId: draggedSceneId,
                            toSceneId: clip.sceneId,
                          }),
                        );
                      }
                      setDraggedSceneId(null);
                    }}
                    onClick={() => {
                      dispatch(setSelectedClipId(clip.sceneId));
                      onSeekFrame(clip.startFrame);
                    }}
                    style={{ left: `${left}px`, width: `${width}px` }}
                    className={`group absolute top-1.5 flex h-9 cursor-pointer items-center overflow-hidden rounded-xl border transition ${
                      isFailed
                        ? 'border-[#EF4444] ring-1 ring-[#EF4444]/50'
                        : isSelected
                          ? 'border-[#22C55E] ring-2 ring-[#22C55E]/40'
                          : 'border-white/15 hover:border-white/40'
                    } ${present.trackControls.visuals.muted ? 'opacity-45' : ''}`}
                  >
                    {clip.mediaUrl ? (
                      <img
                        src={clip.mediaUrl}
                        alt={`Scene ${clip.orderIndex}`}
                        className="h-full w-10 shrink-0 object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-8 shrink-0 items-center justify-center bg-[#152019] text-[10px] text-gray-400">
                        {isFailed ? (
                          <AlertCircle className="h-3.5 w-3.5 text-[#EF4444]" />
                        ) : (
                          `#${clip.orderIndex}`
                        )}
                      </div>
                    )}
                    <div className="flex min-w-0 flex-1 flex-col justify-center bg-[#152019] px-2 h-full">
                      <span className="truncate text-[10px] font-semibold text-white">
                        S{clip.orderIndex} · {isFailed ? 'Failed' : clip.cameraMotion}
                      </span>
                      {isFailed && projectId ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void regenerateVisual({
                              sceneId: clip.sceneId,
                              projectId,
                              visualPrompt: clip.visualPrompt,
                            });
                          }}
                          className="inline-flex w-fit items-center gap-1 rounded-full bg-[#EF4444] px-1.5 py-0.5 text-[9px] font-bold text-white hover:bg-red-600"
                        >
                          <RefreshCw className="h-2.5 w-2.5" />
                          Retry
                        </button>
                      ) : (
                        <span className="font-mono text-[9px] text-[#22C55E]">
                          {(clip.durationInFrames / fps).toFixed(1)}s
                        </span>
                      )}
                    </div>

                    {/* Right Edge Trim Handle */}
                    <div
                      title="Drag to trim duration"
                      onMouseDown={(e) =>
                        startEdgeTrim(e, clip.sceneId, clip.durationInFrames)
                      }
                      className="h-full w-2 shrink-0 cursor-ew-resize bg-[#22C55E]/40 opacity-0 transition group-hover:opacity-100 hover:bg-[#22C55E]"
                    />
                  </div>
                );
              })}
            </div>

            {/* Track 3: Voiceover */}
            <div className="relative h-12 border-b border-white/5 bg-[#0C140F]">
              {present.audioTrack.map((clip, idx) => {
                const left = Math.round(clip.startFrame * pxPerFrame);
                const width = Math.max(28, Math.round(clip.durationInFrames * pxPerFrame) - 3);
                const isSelected = selectedClipId === clip.sceneId;

                return (
                  <button
                    key={clip.id}
                    type="button"
                    onClick={() => {
                      dispatch(setSelectedClipId(clip.sceneId));
                      onSeekFrame(clip.startFrame);
                    }}
                    style={{ left: `${left}px`, width: `${width}px` }}
                    className={`absolute top-2 flex h-8 items-center justify-between overflow-hidden rounded-xl border px-2.5 text-[10px] font-medium transition ${
                      present.trackControls.voiceover.muted
                        ? 'border-gray-700 bg-gray-800/50 text-gray-500'
                        : isSelected
                          ? 'border-[#22C55E] bg-[#15803D] text-white'
                          : 'border-[#22C55E]/40 bg-[#121C16] text-[#22C55E] hover:border-[#22C55E]'
                    }`}
                  >
                    <span className="truncate">
                      {clip.audioUrl ? `VO #${idx + 1}` : `No Audio #${idx + 1}`}
                    </span>
                    <span className="ml-1 flex items-end gap-0.5 h-3 opacity-80">
                      <span className="w-0.5 h-2 bg-current rounded-full" />
                      <span className="w-0.5 h-3 bg-current rounded-full" />
                      <span className="w-0.5 h-1.5 bg-current rounded-full" />
                      <span className="w-0.5 h-2.5 bg-current rounded-full" />
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Track 4: SFX Markers */}
            <div className="relative h-12 border-b border-white/5 bg-[#0E1812]">
              {present.sfxTrack.map((sfx) => {
                const left = Math.round(sfx.frame * pxPerFrame);
                return (
                  <div
                    key={sfx.id}
                    style={{ left: `${left}px` }}
                    onClick={() => onSeekFrame(sfx.frame)}
                    className={`absolute top-2.5 inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-semibold transition ${
                      present.trackControls.sfx.muted
                        ? 'border-gray-700 bg-gray-800 text-gray-500'
                        : 'border-[#22C55E]/50 bg-[#22C55E]/20 text-[#22C55E] hover:bg-[#22C55E]/30'
                    }`}
                  >
                    <span className="h-2 w-2 rotate-45 bg-[#22C55E]" />
                    <span>{sfx.sfxType}</span>
                    {!present.trackControls.sfx.locked && (
                      <button
                        type="button"
                        aria-label={`Remove ${sfx.sfxType}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          dispatch(removeSfxClip(sfx.id));
                        }}
                        className="ml-0.5 rounded-full hover:text-white"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Track 5: Full-length Soft Sage BGM Bar */}
            <div className="relative h-12 bg-[#0C140F]">
              <div
                style={{ width: `${Math.max(120, Math.round(totalFrames * pxPerFrame))}px` }}
                className={`absolute left-0 top-2 flex h-8 items-center justify-between rounded-xl px-3 text-[11px] font-semibold transition ${
                  present.trackControls.bgm.muted || !present.bgmTrack.url
                    ? 'border border-dashed border-white/15 bg-white/5 text-gray-500'
                    : 'bg-[#DCEADF] text-[#15803D]'
                }`}
              >
                <span className="truncate">
                  {present.bgmTrack.url
                    ? `BGM · ${present.bgmTrack.url.split('/').pop()} (${Math.round(present.bgmTrack.volume * 100)}%)`
                    : 'No BGM Selected (configure in Audio Mixer below)'}
                </span>
              </div>
            </div>

            {/* Draggable Emerald Playhead Overlay */}
            <div
              style={{ left: `${playheadLeftPx}px` }}
              onMouseDown={handleRulerMouseDown}
              className="pointer-events-auto absolute top-0 bottom-0 z-20 w-0.5 cursor-ew-resize bg-[#22C55E] shadow-[0_0_10px_rgba(34,197,94,0.9)]"
            >
              <div className="-ml-1.5 h-3 w-3.5 rounded-b-md bg-[#22C55E]" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

