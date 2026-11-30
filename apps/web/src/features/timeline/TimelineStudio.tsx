import { ProjectDTO, SceneDTO } from '@studio/shared-types';
import {
  VIDEO_FPS,
  VideoComposition,
  VideoCompositionProps,
  calculateSceneTimings,
  getVideoDimensions,
  scaleCompositionPropsToFps,
  timelineStateToCompositionProps,
} from '@studio/video-engine/browser';
import { Player, PlayerRef } from '@remotion/player';
import {
  Eye,
  Pause,
  Play,
  Redo2,
  SkipBack,
  Undo2,
  Video,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/store';
import {
  useRenderProjectMutation,
  useSaveProjectTimelineMutation,
} from '@/features/projects/projectsApi';
import { toggleSafeZoneVisible } from '@/features/projects/projectsSlice';
import { useGetBrandKitsQuery } from '@/features/vault/vaultApi';
import { SafeZoneOverlay } from './SafeZoneOverlay';
import { TimelineDock } from './TimelineDock';
import { TimelineInspectorPanel } from './TimelineInspectorPanel';
import {
  initTimelineFromProject,
  redoTimeline,
  setCurrentFrame,
  setIsPlaying,
  setSaveStatus,
  undoTimeline,
} from './timelineSlice';
import { useTimelineShortcuts } from './useTimelineShortcuts';

interface TimelineStudioProps {
  project: ProjectDTO;
  scenes: SceneDTO[];
  allAssetsReady: boolean;
  isRenderingExternal?: boolean;
}

function formatTimecode(frame: number, fps: number): string {
  const safeFrames = Math.max(0, Math.round(frame));
  const totalSeconds = Math.floor(safeFrames / fps);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  const remFrames = safeFrames % fps;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(remFrames).padStart(2, '0')}`;
}

export function TimelineStudio({
  project,
  scenes,
  allAssetsReady,
  isRenderingExternal = false,
}: TimelineStudioProps) {
  const dispatch = useAppDispatch();
  const playerRef = useRef<PlayerRef>(null);

  const present = useAppSelector((state) => state.timeline.present);
  const currentFrame = useAppSelector((state) => state.timeline.currentFrame);
  const isPlaying = useAppSelector((state) => state.timeline.isPlaying);
  const mutationVersion = useAppSelector((state) => state.timeline.mutationVersion);
  const canUndo = useAppSelector((state) => state.timeline.past.length > 0);
  const canRedo = useAppSelector((state) => state.timeline.future.length > 0);
  const safeZoneVisible = useAppSelector((state) => state.projects.safeZoneVisible);

  const [saveTimeline] = useSaveProjectTimelineMutation();
  const [renderProject, { isLoading: isQueuingRender }] = useRenderProjectMutation();
  const { data: brandKits = [] } = useGetBrandKitsQuery();

  // Hydrate / sync Redux timelineState from Project + Scenes
  useEffect(() => {
    dispatch(initTimelineFromProject({ project, scenes }));
  }, [project, scenes, dispatch]);

  // Debounced auto-persist (800ms) whenever user or AI agent mutates present timeline
  const lastSavedVersionRef = useRef<number>(mutationVersion);
  useEffect(() => {
    if (!present || mutationVersion === 0) return;
    if (mutationVersion === lastSavedVersionRef.current) return;

    dispatch(setSaveStatus({ status: 'saving' }));

    const timer = setTimeout(() => {
      lastSavedVersionRef.current = mutationVersion;
      void saveTimeline({ id: project.id, timeline: present })
        .unwrap()
        .then(() => {
          dispatch(setSaveStatus({ status: 'saved' }));
        })
        .catch((err) => {
          dispatch(
            setSaveStatus({
              status: 'error',
              errorMessage: err instanceof Error ? err.message : 'Save failed',
            }),
          );
        });
    }, 800);

    return () => clearTimeout(timer);
  }, [mutationVersion, present, project.id, saveTimeline, dispatch]);

  const previewFps = 60;
  const fps = present?.fps || VIDEO_FPS;

  // Sync Remotion Player events -> Redux frame & play state
  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;

    const onFrameUpdate = (e: { detail: { frame: number } }) => {
      const timelineFrame = Math.round((e.detail.frame * fps) / previewFps);
      dispatch(setCurrentFrame(timelineFrame));
    };
    const onPlay = () => dispatch(setIsPlaying(true));
    const onPause = () => dispatch(setIsPlaying(false));
    const onEnded = () => dispatch(setIsPlaying(false));

    player.addEventListener('frameupdate', onFrameUpdate);
    player.addEventListener('play', onPlay);
    player.addEventListener('pause', onPause);
    player.addEventListener('ended', onEnded);

    return () => {
      player.removeEventListener('frameupdate', onFrameUpdate);
      player.removeEventListener('play', onPlay);
      player.removeEventListener('pause', onPause);
      player.removeEventListener('ended', onEnded);
    };
  }, [dispatch, fps, previewFps, present?.aspectRatio]);

  const handleSeekFrame = useCallback(
    (frame: number) => {
      dispatch(setCurrentFrame(frame));
      const playerFrame = Math.round((frame * previewFps) / fps);
      playerRef.current?.seekTo(playerFrame);
    },
    [dispatch, fps, previewFps],
  );

  const handleTogglePlay = useCallback(() => {
    playerRef.current?.toggle();
  }, []);

  const handlePause = useCallback(() => {
    playerRef.current?.pause();
    dispatch(setIsPlaying(false));
  }, [dispatch]);

  const handleSaveAndRender = async () => {
    if (!present) return;
    dispatch(setSaveStatus({ status: 'saving' }));
    try {
      await saveTimeline({ id: project.id, timeline: present }).unwrap();
      dispatch(setSaveStatus({ status: 'saved' }));
      await renderProject(project.id).unwrap();
    } catch (err) {
      dispatch(
        setSaveStatus({
          status: 'error',
          errorMessage: err instanceof Error ? err.message : 'Save failed',
        }),
      );
    }
  };

  const activeBrandKit = useMemo(() => {
    if (!project.brandKitId) return undefined;
    const match = brandKits.find((k) => k.id === project.brandKitId);
    if (!match) return undefined;
    return {
      logoUrl: match.logoUrl,
      logoPosition: match.logoPosition,
      logoOpacity: match.logoOpacity,
      captionTheme: match.captionTheme,
    };
  }, [project.brandKitId, brandKits]);

  const compositionProps: VideoCompositionProps = useMemo(() => {
    const baseProps: VideoCompositionProps = !present
      ? {
          aspectRatio: project.aspectRatio,
          fps: VIDEO_FPS,
          bgmVolume: project.bgmVolume ?? 0.15,
          brandKit: activeBrandKit,
          scenes: [],
        }
      : timelineStateToCompositionProps(present, undefined, activeBrandKit);

    return scaleCompositionPropsToFps(baseProps, previewFps);
  }, [present, project.aspectRatio, project.bgmVolume, activeBrandKit, previewFps]);

  const dimensions = getVideoDimensions(compositionProps.aspectRatio);
  const { totalDurationInFrames } = useMemo(
    () => calculateSceneTimings(compositionProps.scenes, fps),
    [compositionProps.scenes, fps],
  );
  const { totalDurationInFrames: previewDurationInFrames } = useMemo(
    () => calculateSceneTimings(compositionProps.scenes, previewFps),
    [compositionProps.scenes, previewFps],
  );

  useTimelineShortcuts({
    currentFrame,
    totalDurationInFrames,
    fps,
    onTogglePlay: handleTogglePlay,
    onPause: handlePause,
    onSeekFrame: handleSeekFrame,
    enabled: Boolean(present && scenes.length > 0),
  });

  if (!present || scenes.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-[#E6EBE8] bg-white p-10 text-center text-sm text-[#6B7280]">
        Analyze your script first to unlock the Agent-First Timeline Video Editor.
      </div>
    );
  }

  const isPortrait = compositionProps.aspectRatio === '9:16';

  return (
    <div className="space-y-4">
      {/* Upper 2 Zones: 8-col Remotion Player Stage + 4-col AI Copilot / Inspector */}
      <div className="grid grid-cols-12 gap-5">
        {/* Zone 1: Live @remotion/player Stage + Transport Controls */}
        <div className="col-span-12 flex flex-col justify-between rounded-2xl border border-[#E6EBE8] bg-white p-4 shadow-sm lg:col-span-8">
          {/* Top Stage Bar */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[#DCEADF] px-2.5 py-0.5 text-[11px] font-semibold text-[#15803D]">
                {compositionProps.aspectRatio}
              </span>
              <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-semibold text-[#92400E]">
                60fps Engine Preview
              </span>
              {isPortrait && (
                <button
                  type="button"
                  aria-pressed={safeZoneVisible}
                  aria-label="Toggle 9:16 Shorts/Reels Safe Zone overlay"
                  onClick={() => dispatch(toggleSafeZoneVisible())}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E] ${
                    safeZoneVisible
                      ? 'border-[#22C55E] bg-[#0C140F] text-[#22C55E]'
                      : 'border-[#E6EBE8] bg-[#F5F7F6] text-[#111827] hover:bg-[#DCEADF]'
                  }`}
                >
                  <Eye className="h-3 w-3" />
                  Safe Zone
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!canUndo}
                onClick={() => dispatch(undoTimeline())}
                title="Undo (Ctrl+Z)"
                aria-label="Undo timeline edit"
                className="inline-flex items-center gap-1 rounded-full border border-[#E6EBE8] bg-[#F5F7F6] px-3 py-1.5 text-xs font-medium text-[#111827] hover:bg-[#DCEADF] disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E]"
              >
                <Undo2 className="h-3.5 w-3.5" />
                Undo
              </button>
              <button
                type="button"
                disabled={!canRedo}
                onClick={() => dispatch(redoTimeline())}
                title="Redo (Ctrl+Shift+Z)"
                aria-label="Redo timeline edit"
                className="inline-flex items-center gap-1 rounded-full border border-[#E6EBE8] bg-[#F5F7F6] px-3 py-1.5 text-xs font-medium text-[#111827] hover:bg-[#DCEADF] disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E]"
              >
                <Redo2 className="h-3.5 w-3.5" />
                Redo
              </button>
              <button
                type="button"
                disabled={!allAssetsReady || isQueuingRender || isRenderingExternal}
                title={
                  allAssetsReady
                    ? 'Save timeline & render final 1080p MP4'
                    : 'Generate both audio and visuals for all scenes first'
                }
                onClick={() => void handleSaveAndRender()}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#0F1712] px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1C2A21] disabled:cursor-not-allowed disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E]"
              >
                <Video className="h-3.5 w-3.5 text-[#22C55E]" />
                {isQueuingRender || isRenderingExternal
                  ? 'Rendering...'
                  : 'Save & Render MP4'}
              </button>
            </div>
          </div>

          {/* Remotion Player Canvas + Safe Zone Overlay */}
          <div className="flex flex-1 items-center justify-center rounded-2xl bg-[#0C140F] p-3">
            <div
              className={`relative overflow-hidden rounded-xl ring-1 ring-white/10 ${
                isPortrait
                  ? 'w-full max-w-[240px] aspect-[9/16]'
                  : 'w-full max-w-[640px] aspect-video'
              }`}
            >
              <Player
                ref={playerRef}
                component={VideoComposition}
                inputProps={compositionProps}
                durationInFrames={previewDurationInFrames}
                fps={previewFps}
                compositionWidth={dimensions.width}
                compositionHeight={dimensions.height}
                style={{ width: '100%', height: '100%' }}
                controls={false}
                clickToPlay
                spaceKeyToPlayOrPause={false}
              />
              <SafeZoneOverlay visible={safeZoneVisible && isPortrait} />
            </div>
          </div>

          {/* Transport Controls Bar */}
          <div className="mt-3 flex items-center gap-3 rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-3.5 py-2">
            <button
              type="button"
              onClick={() => handleSeekFrame(0)}
              title="Jump to start"
              aria-label="Jump to start"
              className="rounded-full p-1.5 text-[#111827] hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E]"
            >
              <SkipBack className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={handleTogglePlay}
              aria-label={isPlaying ? 'Pause video' : 'Play video'}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0F1712] text-white hover:bg-[#1C2A21] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E]"
            >
              {isPlaying ? (
                <Pause className="h-3.5 w-3.5 text-[#22C55E]" />
              ) : (
                <Play className="h-3.5 w-3.5 fill-[#22C55E] text-[#22C55E]" />
              )}
            </button>

            <input
              type="range"
              min={0}
              max={Math.max(0, totalDurationInFrames - 1)}
              value={Math.min(currentFrame, Math.max(0, totalDurationInFrames - 1))}
              onChange={(e) => handleSeekFrame(Number(e.target.value))}
              aria-label="Frame scrubber"
              className="flex-1 accent-[#22C55E]"
            />

            <span className="shrink-0 font-mono text-xs font-semibold text-[#111827]">
              {formatTimecode(currentFrame, fps)}{' '}
              <span className="text-[#6B7280]">
                / {formatTimecode(totalDurationInFrames, fps)}
              </span>
            </span>
          </div>
        </div>

        {/* Zone 2: Inspector + AI Edit Copilot */}
        <div className="col-span-12 lg:col-span-4 lg:h-[520px]">
          <TimelineInspectorPanel project={project} scenes={scenes} />
        </div>
      </div>

      {/* Zone 3: Bottom Multi-Track Dark Timeline Dock */}
      <TimelineDock
        onSeekFrame={handleSeekFrame}
        scenes={scenes}
        projectId={project.id}
      />
    </div>
  );
}
