import {
  ExtendedTimelineTrackKey,
  SFX_TYPES,
  SceneDTO,
  SfxType,
} from '@studio/shared-types';
import {
  AlertCircle,
  Captions,
  Film,
  Layers,
  Loader2,
  Lock,
  Magnet,
  Mic,
  Music,
  Music2,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  Unlock,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
} from 'lucide-react';
import { MouseEvent as ReactMouseEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/store';
import {
  useAttachMediaToSceneMutation,
  useRegenerateSceneVisualMutation,
} from '@/features/scenes/scenesApi';
import { detectBeatsFromAudioUrl } from './beatDetector';
import {
  addSfxClip,
  clearHighlightedClips,
  removeSfxClip,
  removeWidgetClip,
  reorderVisualClips,
  rippleDeleteVisualClip,
  setBgmBeatFrames,
  setSelectedClipId,
  setSelectedKeyframeOffset,
  setSelectedWidgetId,
  setZoomLevel,
  syncCutsToBeats,
  toggleClipLock,
  toggleMagneticMode,
  toggleTrackLock,
  toggleTrackMute,
  trimVisualClip,
  updateVisualClip,
} from './timelineSlice';

interface TimelineDockProps {
  onSeekFrame: (frame: number) => void;
  scenes?: SceneDTO[];
  projectId?: string;
}

const TRACK_META: Array<{
  key: ExtendedTimelineTrackKey;
  label: string;
  icon: typeof Captions;
}> = [
  { key: 'captions', label: 'Captions', icon: Captions },
  { key: 'widgets', label: 'Widgets', icon: Layers },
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
  const selectedWidgetId = useAppSelector((state) => state.timeline.selectedWidgetId);
  const highlightedClipIds = useAppSelector(
    (state) => state.timeline.highlightedClipIds,
  );
  const [regenerateVisual] = useRegenerateSceneVisualMutation();
  const [attachMediaToScene] = useAttachMediaToSceneMutation();
  const [fileDropTargetSceneId, setFileDropTargetSceneId] = useState<string | null>(
    null,
  );

  useEffect(() => {
    if (highlightedClipIds.length === 0) return;
    const timer = setTimeout(() => {
      dispatch(clearHighlightedClips());
    }, 2000);
    return () => clearTimeout(timer);
  }, [highlightedClipIds, dispatch]);

  const highlightedSet = useMemo(
    () => new Set(highlightedClipIds),
    [highlightedClipIds],
  );

  const sceneStatusById = useMemo(
    () => new Map(scenes.map((s) => [s.id, s.status])),
    [scenes],
  );

  const lanesRef = useRef<HTMLDivElement>(null);
  const [draggedSceneId, setDraggedSceneId] = useState<string | null>(null);
  const [sfxPickerType, setSfxPickerType] = useState<SfxType>('whoosh');
  const [isBeatSyncing, setIsBeatSyncing] = useState(false);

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

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Magnetic Timeline Toggle */}
          <button
            type="button"
            title="Toggle Magnetic Timeline (auto-close gaps on trim or ripple delete)"
            onClick={() => dispatch(toggleMagneticMode())}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-semibold transition ${
              present.magneticMode !== false
                ? 'border-[#22C55E]/60 bg-[#22C55E]/15 text-[#22C55E]'
                : 'border-white/15 bg-[#0C140F] text-gray-400 hover:text-white'
            }`}
          >
            <Magnet className="h-3 w-3" />
            Magnetic
          </button>

          {/* 1-Click BGM Beat Sync */}
          <button
            type="button"
            disabled={!present.bgmTrack.url || isBeatSyncing}
            title={
              present.bgmTrack.url
                ? 'Detect BGM beat peaks and snap unlocked cuts to rhythm'
                : 'Select a BGM track first to enable Beat Sync'
            }
            onClick={async () => {
              if (!present.bgmTrack.url) return;
              setIsBeatSyncing(true);
              try {
                const beats =
                  present.bgmTrack.beatFrames && present.bgmTrack.beatFrames.length > 0
                    ? present.bgmTrack.beatFrames
                    : await detectBeatsFromAudioUrl(present.bgmTrack.url, fps);
                dispatch(setBgmBeatFrames(beats));
                dispatch(syncCutsToBeats({ beatFrames: beats, toleranceFrames: 12 }));
              } finally {
                setIsBeatSyncing(false);
              }
            }}
            className="inline-flex items-center gap-1 rounded-full border border-[#22C55E]/50 bg-[#0C140F] px-2.5 py-1 text-[10px] font-semibold text-white transition hover:border-[#22C55E] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {isBeatSyncing ? (
              <Loader2 className="h-3 w-3 animate-spin text-[#22C55E]" />
            ) : (
              <Music2 className="h-3 w-3 text-[#22C55E]" />
            )}
            🎵 Beat Sync
          </button>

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
            const ctrl =
              (track.key === 'widgets'
                ? present.trackControls.widgets
                : present.trackControls[track.key]) ?? { muted: false, locked: false };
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
                const isHighlighted = highlightedSet.has(seg.sceneId);

                return (
                  <div
                    key={seg.id}
                    onClick={() => {
                      dispatch(setSelectedClipId(seg.sceneId));
                      onSeekFrame(seg.startFrame);
                    }}
                    style={{ left: `${left}px`, width: `${width}px` }}
                    className={`group absolute top-2 flex h-8 cursor-pointer items-center justify-between gap-1 overflow-hidden rounded-full px-2.5 text-left text-[11px] font-semibold transition ${
                      present.trackControls.captions.muted
                        ? 'bg-gray-800 text-gray-500 opacity-50'
                        : isSelected
                          ? 'bg-[#22C55E] text-[#0C140F] ring-2 ring-white'
                          : 'bg-[#FEF3C7] text-[#92400E] hover:brightness-95'
                    } ${isHighlighted ? 'ring-2 ring-emerald-400 animate-pulse' : ''}`}
                  >
                    <div className="flex min-w-0 items-center gap-1">
                      <span className="shrink-0 font-bold">#{idx + 1}</span>
                      {seg.captionTemplate && (
                        <span className="shrink-0 rounded bg-black/15 px-1 text-[8px] font-bold uppercase">
                          {seg.captionTemplate.slice(0, 4)}
                        </span>
                      )}
                      <span className="truncate">{seg.text || 'Captions'}</span>
                    </div>
                    <button
                      type="button"
                      title={
                        seg.isLocked
                          ? 'Unlock caption segment'
                          : 'Lock caption segment from AI edits'
                      }
                      onClick={(e) => {
                        e.stopPropagation();
                        dispatch(
                          toggleClipLock({ track: 'captions', id: seg.sceneId }),
                        );
                      }}
                      className={`shrink-0 rounded-full p-0.5 transition ${
                        seg.isLocked
                          ? 'bg-[#0C140F] text-[#22C55E] opacity-100'
                          : 'opacity-0 group-hover:opacity-75 hover:bg-black/10'
                      }`}
                    >
                      {seg.isLocked ? (
                        <Lock className="h-2.5 w-2.5" />
                      ) : (
                        <Unlock className="h-2.5 w-2.5" />
                      )}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Track 1.5: Motion-Graphics Widgets */}
            <div className="relative h-12 border-b border-white/5 bg-[#0E1812]">
              {(present.widgetTrack ?? []).length === 0 ? (
                <div className="flex h-full items-center px-3 text-[10px] text-gray-500">
                  No widgets yet — open the Widgets drawer or ask Copilot to add counters, news cards &amp; highlights
                </div>
              ) : (
                (present.widgetTrack ?? []).map((widget) => {
                  const left = Math.round(widget.startFrame * pxPerFrame);
                  const width = Math.max(
                    56,
                    Math.round(widget.durationInFrames * pxPerFrame) - 3,
                  );
                  const isSelected = selectedWidgetId === widget.id;
                  const widgetsMuted = present.trackControls.widgets?.muted ?? false;
                  const widgetsLocked = present.trackControls.widgets?.locked ?? false;
                  const shortLabel =
                    widget.type === 'ANIMATED_COUNTER'
                      ? `${widget.props.prefix ?? ''}${widget.props.endValue}${widget.props.suffix ?? ''}`
                      : widget.type === 'NEWSPAPER_HIGHLIGHT'
                        ? widget.props.highlightedPhrase
                        : widget.props.title;

                  return (
                    <div
                      key={widget.id}
                      onClick={() => {
                        dispatch(setSelectedWidgetId(widget.id));
                        onSeekFrame(widget.startFrame);
                      }}
                      style={{ left: `${left}px`, width: `${width}px` }}
                      className={`group absolute top-2 flex h-8 cursor-pointer items-center justify-between gap-1 overflow-hidden rounded-full border px-2.5 text-[10px] font-semibold transition ${
                        widgetsMuted
                          ? 'border-gray-700 bg-gray-800 text-gray-500 opacity-50'
                          : isSelected
                            ? 'border-white bg-[#22C55E] text-[#0C140F] ring-2 ring-white'
                            : 'border-[#22C55E]/60 bg-[#152019] text-[#22C55E] hover:border-[#22C55E]'
                      }`}
                    >
                      <span className="truncate">{shortLabel}</span>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <button
                          type="button"
                          title={widget.isLocked ? 'Unlock widget' : 'Lock widget'}
                          onClick={(e) => {
                            e.stopPropagation();
                            dispatch(
                              toggleClipLock({ track: 'widgets', id: widget.id }),
                            );
                          }}
                          className="rounded-full p-0.5 opacity-75 hover:opacity-100"
                        >
                          {widget.isLocked ? (
                            <Lock className="h-2.5 w-2.5" />
                          ) : (
                            <Unlock className="h-2.5 w-2.5" />
                          )}
                        </button>
                        {!widgetsLocked && !widget.isLocked && (
                          <button
                            type="button"
                            aria-label="Remove widget"
                            onClick={(e) => {
                              e.stopPropagation();
                              dispatch(removeWidgetClip(widget.id));
                            }}
                            className="rounded-full p-0.5 opacity-75 hover:opacity-100"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Track 2: Visuals (Filmstrip + Drag Reorder + Edge Trim + Keyframes + Lock) */}
            <div className="relative h-12 border-b border-white/5 bg-[#0E1812]">
              {present.visualTrack.map((clip) => {
                const left = Math.round(clip.startFrame * pxPerFrame);
                const width = Math.max(36, Math.round(clip.durationInFrames * pxPerFrame) - 3);
                const isSelected = selectedClipId === clip.sceneId;
                const isFailed = sceneStatusById.get(clip.sceneId) === 'FAILED';
                const isHighlighted = highlightedSet.has(clip.sceneId);
                const hasManualEdits = (clip.manuallyEditedFields?.length ?? 0) > 0;

                return (
                  <div
                    key={clip.id}
                    draggable={!present.trackControls.visuals.locked && !clip.isLocked}
                    onDragStart={() => setDraggedSceneId(clip.sceneId)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (e.dataTransfer.types.includes('Files')) {
                        setFileDropTargetSceneId(clip.sceneId);
                      }
                    }}
                    onDragLeave={() => {
                      if (fileDropTargetSceneId === clip.sceneId) {
                        setFileDropTargetSceneId(null);
                      }
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      setFileDropTargetSceneId(null);
                      const droppedFile = e.dataTransfer.files?.[0];
                      if (droppedFile && projectId) {
                        void attachMediaToScene({
                          sceneId: clip.sceneId,
                          projectId,
                          file: droppedFile,
                        })
                          .unwrap()
                          .then((updatedScene) => {
                            if (updatedScene.mediaUrl) {
                              dispatch(
                                updateVisualClip({
                                  sceneId: clip.sceneId,
                                  mediaUrl: updatedScene.mediaUrl,
                                  mediaType: updatedScene.mediaType,
                                }),
                              );
                            }
                          });
                        return;
                      }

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
                      fileDropTargetSceneId === clip.sceneId
                        ? 'border-[#22C55E] ring-2 ring-[#22C55E] bg-[#152019]'
                        : isHighlighted
                          ? 'border-emerald-400 ring-2 ring-emerald-400 animate-pulse shadow-[0_0_16px_rgba(34,197,94,0.45)]'
                          : isFailed
                            ? 'border-[#EF4444] ring-1 ring-[#EF4444]/50'
                            : isSelected
                              ? 'border-[#22C55E] ring-2 ring-[#22C55E]/40'
                              : clip.isLocked
                                ? 'border-[#22C55E]/50'
                                : 'border-white/15 hover:border-white/40'
                    } ${present.trackControls.visuals.muted ? 'opacity-45' : ''}`}
                  >
                    {clip.mediaUrl ? (
                      clip.mediaType === 'video' ? (
                        <div className="flex h-full w-10 shrink-0 items-center justify-center bg-[#0D1710] text-[9px] font-bold text-[#22C55E]">
                          MP4
                        </div>
                      ) : (
                        <img
                          src={clip.mediaUrl}
                          alt={`Scene ${clip.orderIndex}`}
                          className="h-full w-10 shrink-0 object-cover"
                        />
                      )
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
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-[10px] font-semibold text-white">
                          S{clip.orderIndex} · {isFailed ? 'Failed' : clip.cameraMotion}
                        </span>
                        <div className="flex shrink-0 items-center gap-0.5">
                          {!clip.isLocked &&
                            !present.trackControls.visuals.locked &&
                            present.visualTrack.length > 1 && (
                              <button
                                type="button"
                                title="Ripple delete clip"
                                aria-label={`Ripple delete Scene ${clip.orderIndex}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  dispatch(rippleDeleteVisualClip(clip.sceneId));
                                }}
                                className="rounded p-0.5 text-gray-400 opacity-0 transition hover:bg-red-500/20 hover:text-red-400 group-hover:opacity-100"
                              >
                                <Trash2 className="h-2.5 w-2.5" />
                              </button>
                            )}
                          <button
                            type="button"
                            title={
                              clip.isLocked
                                ? 'Unlock clip for AI Copilot'
                                : hasManualEdits
                                  ? `Lock clip (${clip.manuallyEditedFields?.join(', ')} edited)`
                                  : 'Lock clip from AI edits'
                            }
                            onClick={(e) => {
                              e.stopPropagation();
                              dispatch(
                                toggleClipLock({ track: 'visuals', id: clip.sceneId }),
                              );
                            }}
                            className={`shrink-0 rounded p-0.5 transition ${
                              clip.isLocked
                                ? 'bg-[#22C55E]/20 text-[#22C55E]'
                                : hasManualEdits
                                  ? 'text-amber-300 opacity-85 hover:opacity-100'
                                  : 'text-gray-400 opacity-0 group-hover:opacity-100 hover:text-white'
                            }`}
                          >
                            {clip.isLocked ? (
                              <Lock className="h-2.5 w-2.5" />
                            ) : (
                              <Unlock className="h-2.5 w-2.5" />
                            )}
                          </button>
                        </div>
                      </div>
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
                          {clip.layoutMode && clip.layoutMode !== 'full'
                            ? ` · ${clip.layoutMode === 'split_vertical' ? 'T/B' : 'L/R'}`
                            : ''}
                          {clip.foregroundCutout ? ' · 2.5D' : ''}
                          {clip.keyframes && clip.keyframes.length > 0
                            ? ` · ${clip.keyframes.length}◆`
                            : ''}
                        </span>
                      )}
                    </div>

                    {/* Clickable Keyframe Diamond Markers */}
                    {clip.keyframes && clip.keyframes.length > 0 && (
                      <div className="pointer-events-none absolute inset-x-0 bottom-0.5 h-2.5">
                        {clip.keyframes.map((kf) => {
                          const kfLeft = Math.max(
                            4,
                            Math.min(width - 10, Math.round(kf.frameOffset * pxPerFrame)),
                          );
                          return (
                            <button
                              key={`kf-${clip.sceneId}-${kf.frameOffset}`}
                              type="button"
                              title={`Keyframe @ ${(kf.frameOffset / fps).toFixed(2)}s (scale ${kf.scale}x)`}
                              onClick={(e) => {
                                e.stopPropagation();
                                dispatch(setSelectedClipId(clip.sceneId));
                                dispatch(setSelectedKeyframeOffset(kf.frameOffset));
                                onSeekFrame(clip.startFrame + kf.frameOffset);
                              }}
                              style={{ left: `${kfLeft}px` }}
                              className="pointer-events-auto absolute bottom-0 h-2 w-2 -translate-x-1/2 rotate-45 border border-[#0C140F] bg-[#FACC15] shadow-sm transition hover:scale-125 hover:bg-[#22C55E]"
                            />
                          );
                        })}
                      </div>
                    )}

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
                    <button
                      type="button"
                      title={sfx.isLocked ? 'Unlock SFX' : 'Lock SFX'}
                      onClick={(e) => {
                        e.stopPropagation();
                        dispatch(toggleClipLock({ track: 'sfx', id: sfx.id }));
                      }}
                      className={`rounded-full p-0.5 ${
                        sfx.isLocked
                          ? 'text-white'
                          : 'text-[#22C55E]/70 hover:text-white'
                      }`}
                    >
                      {sfx.isLocked ? (
                        <Lock className="h-2.5 w-2.5" />
                      ) : (
                        <Unlock className="h-2.5 w-2.5" />
                      )}
                    </button>
                    {!present.trackControls.sfx.locked && !sfx.isLocked && (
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

            {/* Track 5: Full-length Soft Sage BGM Bar + Beat Tick Markers */}
            <div className="relative h-12 bg-[#0C140F]">
              <div
                style={{ width: `${Math.max(120, Math.round(totalFrames * pxPerFrame))}px` }}
                className={`relative left-0 top-2 flex h-8 items-center justify-between overflow-hidden rounded-xl px-3 text-[11px] font-semibold transition ${
                  present.trackControls.bgm.muted || !present.bgmTrack.url
                    ? 'border border-dashed border-white/15 bg-white/5 text-gray-500'
                    : 'bg-[#DCEADF] text-[#15803D]'
                }`}
              >
                <span className="relative z-10 truncate">
                  {present.bgmTrack.url
                    ? `BGM · ${present.bgmTrack.url.split('/').pop()} (${Math.round(present.bgmTrack.volume * 100)}%)${
                        present.bgmTrack.beatFrames?.length
                          ? ` · ${present.bgmTrack.beatFrames.length} beats`
                          : ''
                      }`
                    : 'No BGM Selected (configure in Audio Mixer below)'}
                </span>

                {(present.bgmTrack.beatFrames ?? []).map((beatFrame, bIdx) => {
                  if (beatFrame > totalFrames) return null;
                  const beatLeftPx = Math.round(beatFrame * pxPerFrame);
                  return (
                    <span
                      key={`beat-${beatFrame}-${bIdx}`}
                      title={`Beat @ ${(beatFrame / fps).toFixed(2)}s`}
                      style={{ left: `${beatLeftPx}px` }}
                      className="pointer-events-none absolute top-0 bottom-0 w-px bg-[#22C55E]/70"
                    />
                  );
                })}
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

