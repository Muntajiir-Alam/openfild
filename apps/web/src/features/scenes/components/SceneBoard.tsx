import {
  ASPECT_RATIOS,
  AspectRatio,
  AutoPilotFailedPayload,
  AutoPilotProgressPayload,
  AutoPilotReadyForPublishPayload,
  CAMERA_MOTIONS,
  CameraMotion,
  JobFailedPayload,
  JobProgressPayload,
  OPUSCAR_STYLES,
  ProjectThumbnailReadyPayload,
  PublishStatusPayload,
  SOCKET_EVENTS,
  SceneTakeReadyPayload,
} from '@studio/shared-types';
import {
  AlertTriangle,
  BookmarkPlus,
  Check,
  Copy,
  Download,
  Edit3,
  Film,
  FolderOpen,
  ImageIcon,
  Loader2,
  Mic,
  Music,
  Plus,
  Radio,
  Sparkles,
  Trash2,
  Users,
  Video,
  X,
} from 'lucide-react';
import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/store';
import { useGetBgmTracksQuery } from '@/features/audio/audioApi';
import { VoiceSelector } from '@/features/audio/components/VoiceSelector';
import { AutoPilotBanner } from '@/features/jobs/AutoPilotBanner';
import { JobProgressPanel } from '@/features/jobs/components/JobProgressPanel';
import {
  clearProjectJobFeed,
  hydrateJobsFromSnapshot,
  receiveJobFailed,
  receiveJobProgress,
} from '@/features/jobs/jobsSlice';
import {
  PipelineStepper,
  StepperStageId,
} from '@/features/pipeline/components/PipelineStepper';
import {
  projectsApi,
  useAnalyzeProjectMutation,
  useDeleteProjectMutation,
  useDuplicateProjectMutation,
  useGenerateProjectAudioMutation,
  useGenerateProjectVisualsMutation,
  useGetProjectDetailQuery,
  useRenderProjectMutation,
  useUpdateProjectAudioSettingsMutation,
  useUpdateProjectMutation,
} from '@/features/projects/projectsApi';
import {
  setActiveProjectId,
  setActiveView,
  setStudioSectionFocus,
} from '@/features/projects/projectsSlice';
import { useCreateTemplateMutation } from '@/features/projects/templatesApi';
import { PublishQueue } from '@/features/publish/components/PublishQueue';
import { publishApi } from '@/features/publish/publishApi';
import {
  useCreateSceneMutation,
  useReorderScenesMutation,
} from '@/features/scenes/scenesApi';
import { TimelineStudio } from '@/features/timeline/TimelineStudio';
import { updateBgmTrack } from '@/features/timeline/timelineSlice';
import { ThumbnailCard } from '@/features/projects/ThumbnailCard';
import { AssetPickerModal } from '@/features/vault/components/AssetPickerModal';
import { getSocketClient } from '@/shared/realtime/socketClient';
import { ConfirmModal } from '@/shared/ui/ConfirmModal';
import { SceneBoardSkeleton } from '@/shared/ui/Skeletons';
import { pushToast } from '@/shared/ui/toastSlice';
import { SceneCard } from './SceneCard';

interface SceneBoardProps {
  projectId: string;
}

export function SceneBoard({ projectId }: SceneBoardProps) {
  const dispatch = useAppDispatch();
  const { data, isLoading, isError, refetch } = useGetProjectDetailQuery(projectId);
  const { data: bgmTracks = [] } = useGetBgmTracksQuery();
  const [analyzeProject, { isLoading: isTriggeringAnalysis }] =
    useAnalyzeProjectMutation();
  const [generateProjectAudio, { isLoading: isGeneratingAudio }] =
    useGenerateProjectAudioMutation();
  const [generateProjectVisuals, { isLoading: isGeneratingVisuals }] =
    useGenerateProjectVisualsMutation();
  const [updateProject, { isLoading: isUpdatingVoice }] = useUpdateProjectMutation();
  const [updateAudioSettings, { isLoading: isSavingBgm }] =
    useUpdateProjectAudioSettingsMutation();
  const [renderProject, { isLoading: isRendering }] = useRenderProjectMutation();
  const liveProgressByJobId = useAppSelector((state) => state.jobs.liveProgressByJobId);
  const studioSectionFocus = useAppSelector(
    (state) => state.projects.studioSectionFocus,
  );
  const publishSectionRef = useRef<HTMLDivElement>(null);

  const [socketConnected, setSocketConnected] = useState(false);
  const [latestFailure, setLatestFailure] = useState<string | null>(null);
  const [bgmUrlDraft, setBgmUrlDraft] = useState('');
  const [bgmVolumeDraft, setBgmVolumeDraft] = useState(0.15);
  const [autoTrimSilenceDraft, setAutoTrimSilenceDraft] = useState(true);
  const [studioVoiceEqDraft, setStudioVoiceEqDraft] = useState(true);
  const [bgmSavedNotice, setBgmSavedNotice] = useState(false);
  const [studioMode, setStudioMode] = useState<'timeline' | 'storyboard'>('timeline');
  const [liveAutoPilot, setLiveAutoPilot] = useState<AutoPilotProgressPayload | null>(
    null,
  );
  const [duplicateProject, { isLoading: isDuplicatingProject }] =
    useDuplicateProjectMutation();
  const [deleteProject, { isLoading: isDeletingProject }] =
    useDeleteProjectMutation();
  const [createTemplate, { isLoading: isSavingTemplate }] =
    useCreateTemplateMutation();
  const [createScene, { isLoading: isCreatingScene }] = useCreateSceneMutation();
  const [reorderScenes] = useReorderScenesMutation();

  const [confirmDeleteProjectOpen, setConfirmDeleteProjectOpen] = useState(false);
  const [editProjectModalOpen, setEditProjectModalOpen] = useState(false);
  const [addSceneModalOpen, setAddSceneModalOpen] = useState(false);
  const [bgmPickerOpen, setBgmPickerOpen] = useState(false);

  const [editTitle, setEditTitle] = useState('');
  const [editStylePreset, setEditStylePreset] = useState('');
  const [editAspectRatio, setEditAspectRatio] = useState<AspectRatio>('9:16');
  const [editVoiceSpeed, setEditVoiceSpeed] = useState('+5%');
  const [editRawScript, setEditRawScript] = useState('');

  const [newSceneNarration, setNewSceneNarration] = useState('');
  const [newScenePrompt, setNewScenePrompt] = useState('');
  const [newSceneMotion, setNewSceneMotion] = useState<CameraMotion>('zoom_in');
  const [newSceneDuration, setNewSceneDuration] = useState(4);

  useEffect(() => {
    if (data?.jobs) {
      dispatch(hydrateJobsFromSnapshot(data.jobs));
    }
  }, [data?.jobs, dispatch]);

  useEffect(() => {
    if (data?.project) {
      setBgmUrlDraft(data.project.bgmUrl ?? '');
      setBgmVolumeDraft(data.project.bgmVolume ?? 0.15);
      setAutoTrimSilenceDraft(data.project.audioConfig?.autoTrimSilence ?? true);
      setStudioVoiceEqDraft(data.project.audioConfig?.studioVoiceEq ?? true);
    }
  }, [
    data?.project?.id,
    data?.project?.bgmUrl,
    data?.project?.bgmVolume,
    data?.project?.audioConfig?.autoTrimSilence,
    data?.project?.audioConfig?.studioVoiceEq,
  ]);

  useEffect(() => {
    setLatestFailure(null);
    setLiveAutoPilot(null);
    dispatch(clearProjectJobFeed());
    const socket = getSocketClient();

    const handleConnect = () => {
      setSocketConnected(true);
      socket.emit(SOCKET_EVENTS.JOIN_PROJECT, projectId);
    };

    const handleDisconnect = () => {
      setSocketConnected(false);
    };

    const handleJobProgress = (payload: JobProgressPayload) => {
      if (payload.projectId !== projectId) return;
      dispatch(receiveJobProgress(payload));

      if (payload.sceneId && (payload.audioUrl || payload.mediaUrl)) {
        dispatch(
          projectsApi.util.updateQueryData('getProjectDetail', projectId, (draft) => {
            const targetScene = draft.scenes.find((s) => s.id === payload.sceneId);
            if (!targetScene) return;
            if (payload.audioUrl) {
              targetScene.audioUrl = payload.audioUrl;
              if (targetScene.status !== 'MEDIA_READY') {
                targetScene.status = 'AUDIO_READY';
              }
            }
            if (payload.mediaUrl) {
              targetScene.mediaUrl = payload.mediaUrl;
              targetScene.status = 'MEDIA_READY';
            }
          }),
        );
      }

      if (payload.jobType === 'RENDER' && payload.finalVideoUrl) {
        dispatch(
          projectsApi.util.updateQueryData('getProjectDetail', projectId, (draft) => {
            draft.project.finalVideoUrl = payload.finalVideoUrl ?? null;
            draft.project.status = 'DONE';
          }),
        );
      }

      if (
        payload.progress >= 100 ||
        payload.status === 'COMPLETED' ||
        payload.status === 'FAILED'
      ) {
        if (payload.status === 'COMPLETED') {
          setLatestFailure(null);
        }
        void refetch();
      }
    };

    const handleJobFailed = (payload: JobFailedPayload) => {
      if (payload.projectId !== projectId) return;
      dispatch(receiveJobFailed(payload));
      setLatestFailure(payload.errorLog);
      void refetch();
    };

    const handleSceneUpdated = (payload: { projectId: string }) => {
      if (payload.projectId === projectId) {
        void refetch();
      }
    };

    const handleProjectUpdated = (payload: { projectId: string }) => {
      if (payload.projectId === projectId) {
        void refetch();
      }
    };

    const handlePublishStatus = (payload: PublishStatusPayload) => {
      if (payload.projectId !== projectId) return;
      dispatch(
        publishApi.util.updateQueryData('getProjectPublishLogs', projectId, (draft) => {
          const target = draft.find((log) => log.id === payload.logId);
          if (!target) return;
          target.status = payload.status;
          if (payload.platformVideoId !== undefined) {
            target.platformVideoId = payload.platformVideoId ?? null;
          }
          if (payload.videoUrl !== undefined) {
            target.videoUrl = payload.videoUrl ?? null;
          }
          if (payload.errorMessage !== undefined) {
            target.errorMessage = payload.errorMessage ?? null;
          }
        }),
      );
      dispatch(publishApi.util.invalidateTags([{ type: 'PublishLog', id: projectId }]));
      void refetch();
    };

    const handleAutoPilotProgress = (payload: AutoPilotProgressPayload) => {
      if (payload.projectId !== projectId) return;
      setLiveAutoPilot(payload);
      if (payload.state === 'COMPLETED' || payload.state === 'PAUSED') {
        void refetch();
      }
    };

    const handleAutoPilotReady = (payload: AutoPilotReadyForPublishPayload) => {
      if (payload.projectId !== projectId) return;
      setLiveAutoPilot({
        projectId,
        state: 'COMPLETED',
        stage: 'READY_FOR_PUBLISH',
        progress: 100,
        message: 'Auto-Pilot complete! MP4 ready for 1-click publish review.',
        timestamp: payload.timestamp,
      });
      void refetch();
    };

    const handleAutoPilotFailed = (payload: AutoPilotFailedPayload) => {
      if (payload.projectId !== projectId) return;
      setLiveAutoPilot({
        projectId,
        state: 'FAILED',
        stage: payload.failedStage,
        progress: 0,
        message: payload.errorMessage,
        timestamp: payload.timestamp,
      });
      void refetch();
    };

    const handleThumbnailReady = (payload: ProjectThumbnailReadyPayload) => {
      if (payload.projectId !== projectId) return;
      dispatch(
        projectsApi.util.updateQueryData('getProjectDetail', projectId, (draft) => {
          draft.project.thumbnailUrl = payload.thumbnailUrl;
          draft.project.thumbnailHeadline = payload.thumbnailHeadline;
          if (payload.thumbnailBadgeText !== undefined) {
            draft.project.thumbnailBadgeText = payload.thumbnailBadgeText;
          }
        }),
      );
      void refetch();
    };

    const handleSceneTakeReady = (payload: SceneTakeReadyPayload) => {
      if (payload.projectId !== projectId) return;
      dispatch(
        projectsApi.util.updateQueryData('getProjectDetail', projectId, (draft) => {
          const targetScene = draft.scenes.find((s) => s.id === payload.sceneId);
          if (!targetScene) return;
          const existing = targetScene.takes ?? [];
          if (!existing.some((t) => t.id === payload.take.id)) {
            targetScene.takes = [payload.take, ...existing];
          }
        }),
      );
      void refetch();
    };

    if (socket.connected) {
      handleConnect();
    }

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on(SOCKET_EVENTS.JOB_PROGRESS, handleJobProgress);
    socket.on(SOCKET_EVENTS.JOB_FAILED, handleJobFailed);
    socket.on(SOCKET_EVENTS.SCENE_UPDATED, handleSceneUpdated);
    socket.on(SOCKET_EVENTS.SCENE_TAKE_READY, handleSceneTakeReady);
    socket.on(SOCKET_EVENTS.PROJECT_UPDATED, handleProjectUpdated);
    socket.on(SOCKET_EVENTS.PROJECT_THUMBNAIL_READY, handleThumbnailReady);
    socket.on(SOCKET_EVENTS.PUBLISH_STATUS, handlePublishStatus);
    socket.on(SOCKET_EVENTS.AUTOPILOT_PROGRESS, handleAutoPilotProgress);
    socket.on(SOCKET_EVENTS.AUTOPILOT_READY_FOR_PUBLISH, handleAutoPilotReady);
    socket.on(SOCKET_EVENTS.AUTOPILOT_FAILED, handleAutoPilotFailed);

    return () => {
      socket.emit(SOCKET_EVENTS.LEAVE_PROJECT, projectId);
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off(SOCKET_EVENTS.JOB_PROGRESS, handleJobProgress);
      socket.off(SOCKET_EVENTS.JOB_FAILED, handleJobFailed);
      socket.off(SOCKET_EVENTS.SCENE_UPDATED, handleSceneUpdated);
      socket.off(SOCKET_EVENTS.SCENE_TAKE_READY, handleSceneTakeReady);
      socket.off(SOCKET_EVENTS.PROJECT_UPDATED, handleProjectUpdated);
      socket.off(SOCKET_EVENTS.PROJECT_THUMBNAIL_READY, handleThumbnailReady);
      socket.off(SOCKET_EVENTS.PUBLISH_STATUS, handlePublishStatus);
      socket.off(SOCKET_EVENTS.AUTOPILOT_PROGRESS, handleAutoPilotProgress);
      socket.off(SOCKET_EVENTS.AUTOPILOT_READY_FOR_PUBLISH, handleAutoPilotReady);
      socket.off(SOCKET_EVENTS.AUTOPILOT_FAILED, handleAutoPilotFailed);
    };
  }, [projectId, dispatch, refetch]);

  const {
    activeVisualBySceneId,
    activeAudioBySceneId,
    failedJobBySceneId,
    activeRenderJob,
  } = useMemo(() => {
    const visualMap: Record<string, JobProgressPayload> = {};
    const audioMap: Record<string, JobProgressPayload> = {};
    const failedMap: Record<string, JobProgressPayload> = {};
    let renderJob: JobProgressPayload | null = null;

    for (const job of Object.values(liveProgressByJobId)) {
      if (job.status === 'FAILED' && job.sceneId) {
        const existing = failedMap[job.sceneId];
        if (!existing || job.timestamp > existing.timestamp) {
          failedMap[job.sceneId] = job;
        }
        continue;
      }
      if (job.status !== 'QUEUED' && job.status !== 'ACTIVE') continue;

      if (job.jobType === 'RENDER') {
        if (!renderJob || job.timestamp > renderJob.timestamp) {
          renderJob = job;
        }
        continue;
      }

      if (!job.sceneId) continue;

      if (job.jobType === 'SCENE_GEN') {
        visualMap[job.sceneId] = job;
      } else if (job.jobType === 'TTS') {
        audioMap[job.sceneId] = job;
      }
    }

    return {
      activeVisualBySceneId: visualMap,
      activeAudioBySceneId: audioMap,
      failedJobBySceneId: failedMap,
      activeRenderJob: renderJob,
    };
  }, [liveProgressByJobId]);

  useEffect(() => {
    if (studioSectionFocus === 'publish') {
      publishSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      dispatch(setStudioSectionFocus(null));
    } else if (studioSectionFocus === 'storyboard') {
      setStudioMode('storyboard');
      dispatch(setStudioSectionFocus(null));
    } else if (studioSectionFocus === 'timeline') {
      setStudioMode('timeline');
      dispatch(setStudioSectionFocus(null));
    }
  }, [studioSectionFocus, dispatch]);

  if (isLoading) {
    return <SceneBoardSkeleton />;
  }

  if (isError || !data) {
    return (
      <div className="rounded-2xl border border-[#EF4444]/40 bg-red-50 p-6 text-sm text-[#EF4444]">
        Failed to load project details.
      </div>
    );
  }

  const { project, scenes, publishLogs } = data;
  const readyVisualsCount = scenes.filter(
    (s) => s.status === 'MEDIA_READY' || Boolean(s.mediaUrl),
  ).length;
  const readyAudioCount = scenes.filter((s) => Boolean(s.audioUrl)).length;
  const allAssetsReady =
    scenes.length > 0 && readyAudioCount === scenes.length && readyVisualsCount === scenes.length;

  const canRender =
    allAssetsReady &&
    project.status !== 'RENDERING' &&
    project.status !== 'ANALYZING' &&
    !activeRenderJob;

  const handleVoiceChange = async (newVoiceId: string) => {
    await updateProject({
      id: project.id,
      body: { voiceId: newVoiceId },
    }).unwrap();
  };

  const handleSaveBgmSettings = async () => {
    const cleanUrl = bgmUrlDraft.trim() || null;
    dispatch(updateBgmTrack({ url: cleanUrl, volume: bgmVolumeDraft }));
    await updateAudioSettings({
      id: project.id,
      body: {
        bgmUrl: cleanUrl,
        bgmVolume: bgmVolumeDraft,
        audioConfig: {
          autoTrimSilence: autoTrimSilenceDraft,
          studioVoiceEq: studioVoiceEqDraft,
        },
      },
    }).unwrap();
    setBgmSavedNotice(true);
    setTimeout(() => setBgmSavedNotice(false), 1800);
  };

  const handleStepperSelect = (step: StepperStageId) => {
    if (step === 'script') {
      dispatch(setActiveView('scripts'));
    } else if (step === 'scenes' || step === 'assets') {
      setStudioMode('storyboard');
    } else if (step === 'timeline') {
      setStudioMode('timeline');
    } else if (step === 'publish') {
      publishSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="space-y-5">
      <PipelineStepper
        projectStatus={project.status}
        scenesCount={scenes.length}
        allAssetsReady={allAssetsReady}
        onSelectStep={handleStepperSelect}
      />

      <AutoPilotBanner
        project={project}
        liveAutoPilot={liveAutoPilot}
        onJumpToPublish={() =>
          publishSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }
      />

      {/* Studio Action Header Card */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E6EBE8] bg-white p-5 shadow-sm">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-xl font-semibold tracking-tight text-[#111827]">
              {project.title}
            </h2>
            <button
              type="button"
              onClick={() => {
                setEditTitle(project.title);
                setEditStylePreset(project.stylePreset);
                setEditAspectRatio(project.aspectRatio);
                setEditVoiceSpeed(project.voiceSpeed);
                setEditRawScript(project.rawScript);
                setEditProjectModalOpen(true);
              }}
              title="Edit project details, style, aspect ratio & script"
              className="rounded-full border border-[#E6EBE8] bg-[#F5F7F6] p-1.5 text-[#6B7280] hover:border-[#22C55E] hover:text-[#111827]"
            >
              <Edit3 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={isDuplicatingProject}
              onClick={async () => {
                const cloned = await duplicateProject(project.id).unwrap();
                dispatch(
                  pushToast({
                    title: 'Project duplicated',
                    message: cloned.project.title,
                    variant: 'success',
                  }),
                );
                dispatch(setActiveProjectId(cloned.project.id));
              }}
              title="Duplicate project"
              className="rounded-full border border-[#E6EBE8] bg-[#F5F7F6] p-1.5 text-[#6B7280] hover:border-[#22C55E] hover:text-[#111827]"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={isSavingTemplate}
              onClick={async () => {
                await createTemplate({
                  title: project.title,
                  description: `Saved from project (${project.aspectRatio} · ${project.stylePreset})`,
                  rawScript: project.rawScript,
                  stylePreset: project.stylePreset,
                  voiceId: project.voiceId,
                  aspectRatio: project.aspectRatio,
                }).unwrap();
                dispatch(
                  pushToast({
                    title: 'Saved as Reusable Template',
                    variant: 'success',
                  }),
                );
              }}
              title="Save project as template"
              className="rounded-full border border-[#E6EBE8] bg-[#F5F7F6] p-1.5 text-[#15803D] hover:bg-[#DCEADF]"
            >
              <BookmarkPlus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeleteProjectOpen(true)}
              title="Delete project"
              className="rounded-full border border-[#E6EBE8] bg-[#F5F7F6] p-1.5 text-[#EF4444] hover:bg-red-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E6EBE8] bg-[#F5F7F6] px-2.5 py-0.5 text-[11px] font-medium text-[#111827]">
              <Radio
                className={`h-3 w-3 ${socketConnected ? 'text-[#22C55E]' : 'text-gray-400'}`}
              />
              {socketConnected ? 'Live Socket' : 'Connecting...'}
            </span>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-[#6B7280]">
            <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-semibold text-[#92400E]">
              {project.stylePreset}
            </span>
            <span className="rounded-full bg-[#DCEADF] px-2.5 py-0.5 text-[11px] font-semibold text-[#15803D]">
              {project.aspectRatio}
            </span>
            <span>Speed: {project.voiceSpeed}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <VoiceSelector
            compact
            value={project.voiceId}
            disabled={isUpdatingVoice || project.status === 'ANALYZING'}
            onChange={(voiceId) => void handleVoiceChange(voiceId)}
          />

          <button
            type="button"
            disabled={scenes.length === 0 || isGeneratingAudio || project.status === 'ANALYZING'}
            onClick={() => {
              setLatestFailure(null);
              void generateProjectAudio({ projectId: project.id });
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#C8DEC9] bg-[#DCEADF] px-4 py-2 text-xs font-semibold text-[#15803D] transition hover:bg-[#cde0d1] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Mic className="h-3.5 w-3.5" />
            {isGeneratingAudio ? 'Queuing Audio...' : 'Generate Audio'}
          </button>

          <button
            type="button"
            disabled={
              scenes.length === 0 || isGeneratingVisuals || project.status === 'ANALYZING'
            }
            onClick={() => {
              setLatestFailure(null);
              void generateProjectVisuals({ projectId: project.id });
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E6EBE8] bg-[#F5F7F6] px-4 py-2 text-xs font-semibold text-[#111827] transition hover:bg-[#DCEADF] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ImageIcon className="h-3.5 w-3.5 text-[#15803D]" />
            {isGeneratingVisuals ? 'Queuing Visuals...' : 'Generate Visuals'}
          </button>

          <button
            type="button"
            disabled={project.status === 'ANALYZING' || isTriggeringAnalysis}
            onClick={() => {
              setLatestFailure(null);
              void analyzeProject(project.id);
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E6EBE8] bg-white px-4 py-2 text-xs font-semibold text-[#111827] transition hover:bg-[#F5F7F6] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#22C55E]" />
            {project.status === 'ANALYZING' || isTriggeringAnalysis
              ? 'Analyzing...'
              : scenes.length > 0
                ? 'Re-Analyze'
                : 'Analyze Script'}
          </button>

          <button
            type="button"
            disabled={!canRender || isRendering}
            title={
              allAssetsReady
                ? 'Render final 1080p MP4'
                : 'Generate both audio and visuals for all scenes before rendering'
            }
            onClick={() => {
              setLatestFailure(null);
              void renderProject(project.id);
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0F1712] px-5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#1C2A21] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Video className="h-3.5 w-3.5 text-[#22C55E]" />
            {project.status === 'RENDERING' || isRendering || activeRenderJob
              ? `Rendering... ${activeRenderJob?.progress ?? 0}%`
              : 'Render Final Video'}
          </button>
        </div>
      </div>

      {(project.status === 'RENDERING' || activeRenderJob) && (
        <div
          className="rounded-2xl border border-white/10 bg-[#0D1710] p-5 text-white shadow-sm"
          style={{
            backgroundImage:
              'radial-gradient(circle at 100% 0%, rgba(34, 197, 94, 0.2), transparent 55%)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
            <span className="inline-flex items-center gap-2 text-white">
              <Loader2 className="h-4 w-4 animate-spin text-[#22C55E]" />
              Rendering 1080p MP4... {activeRenderJob?.progress ?? 0}%
            </span>
            <span className="text-gray-300">
              {activeRenderJob?.message ?? 'Compositing scenes, captions & audio'}
            </span>
          </div>
          <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full rounded-full bg-[#22C55E] transition-all duration-300"
              style={{ width: `${activeRenderJob?.progress ?? 5}%` }}
            />
          </div>
        </div>
      )}

      {project.status === 'DONE' && project.finalVideoUrl && (
        <div
          className="rounded-2xl border border-white/10 bg-[#0D1710] p-6 text-white shadow-sm"
          style={{
            backgroundImage:
              'radial-gradient(circle at 0% 0%, rgba(34, 197, 94, 0.18), transparent 50%)',
          }}
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="inline-flex rounded-full bg-[#22C55E]/20 px-2.5 py-0.5 text-[11px] font-semibold text-[#22C55E]">
                Export Complete
              </span>
              <h2 className="mt-1.5 text-base font-semibold text-white">
                Final Rendered Video Ready
              </h2>
              <p className="text-xs text-gray-400">
                1080p H.264 MP4 with Ken Burns motion, word-highlighted captions, and mixed audio
              </p>
            </div>
            <a
              href={project.finalVideoUrl}
              download={`${project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'video'}.mp4`}
              className="inline-flex items-center gap-2 rounded-full bg-[#22C55E] px-5 py-2.5 text-xs font-semibold text-[#0C140F] transition hover:bg-emerald-400"
            >
              <Download className="h-4 w-4" />
              Download MP4
            </a>
          </div>
          <div className="flex justify-center rounded-xl bg-black/50 p-3">
            <video
              controls
              src={project.finalVideoUrl}
              className={
                project.aspectRatio === '9:16'
                  ? 'max-h-[520px] rounded-lg'
                  : 'max-h-[460px] w-full max-w-3xl rounded-lg'
              }
            />
          </div>
        </div>
      )}

      {latestFailure && (
        <div className="flex items-start gap-3 rounded-2xl border border-[#EF4444]/40 bg-red-50 p-4 text-xs text-[#EF4444]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">Pipeline Job Failed</p>
            <p className="mt-0.5 opacity-90">{latestFailure}</p>
          </div>
        </div>
      )}

      {/* Primary Studio Mode Switcher: Agent-First Timeline Editor vs Storyboard Cards */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full border border-[#E6EBE8] bg-white p-1 shadow-sm">
          <button
            type="button"
            onClick={() => setStudioMode('timeline')}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              studioMode === 'timeline'
                ? 'bg-[#0F1712] text-white'
                : 'text-[#6B7280] hover:text-[#111827]'
            }`}
          >
            Timeline Editor + AI Copilot
          </button>
          <button
            type="button"
            onClick={() => setStudioMode('storyboard')}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              studioMode === 'storyboard'
                ? 'bg-[#0F1712] text-white'
                : 'text-[#6B7280] hover:text-[#111827]'
            }`}
          >
            Storyboard Cards ({scenes.length})
          </button>
        </div>

        {scenes.length > 0 && (
          <div className="flex items-center gap-2 text-xs">
            <span className="rounded-full border border-[#E6EBE8] bg-white px-3 py-1 font-medium text-[#111827]">
              Audio: {readyAudioCount} / {scenes.length} Ready
            </span>
            <span className="rounded-full bg-[#DCEADF] px-3 py-1 font-semibold text-[#15803D]">
              {readyVisualsCount} / {scenes.length} Visuals Ready
            </span>
          </div>
        )}
      </div>

      {studioMode === 'timeline' && (
        <TimelineStudio
          project={project}
          scenes={scenes}
          allAssetsReady={allAssetsReady}
          isRenderingExternal={Boolean(
            project.status === 'RENDERING' || isRendering || activeRenderJob,
          )}
        />
      )}

      {/* AudioMixer / BGM Card */}
      <div className="rounded-2xl border border-[#E6EBE8] bg-white p-5 shadow-sm">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#DCEADF] text-[#15803D]">
              <Music className="h-4 w-4" />
            </span>
            <h3 className="text-sm font-semibold text-[#111827]">
              Background Music (BGM) &amp; Auto-Ducking Mix
            </h3>
          </div>
          <span className="rounded-full bg-[#F5F7F6] px-2.5 py-0.5 text-xs font-medium text-[#6B7280]">
            Volume: {Math.round(bgmVolumeDraft * 100)}%
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-center">
          <div className="md:col-span-4">
            <select
              value={bgmTracks.some((t) => t.url === bgmUrlDraft) ? bgmUrlDraft : ''}
              onChange={(e) => setBgmUrlDraft(e.target.value)}
              className="w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-3 py-2 text-xs text-[#111827] focus:border-[#22C55E] focus:bg-white focus:outline-none"
            >
              <option value="">No Preset / Custom URL</option>
              {bgmTracks.map((track) => (
                <option key={track.id} value={track.url}>
                  {track.name} ({track.mood})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4 flex items-center gap-1.5">
            <input
              type="text"
              value={bgmUrlDraft}
              onChange={(e) => setBgmUrlDraft(e.target.value)}
              placeholder="Paste custom MP3/WAV URL or pick local"
              className="w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-3 py-2 text-xs text-[#111827] placeholder-gray-400 focus:border-[#22C55E] focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setBgmPickerOpen(true)}
              title="Pick or upload local BGM track"
              className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-2.5 py-2 text-xs font-semibold text-[#111827] hover:border-[#22C55E] hover:bg-[#DCEADF]/60"
            >
              <FolderOpen className="h-3.5 w-3.5 text-[#15803D]" />
            </button>
          </div>

          <div className="flex items-center gap-3 md:col-span-2">
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={bgmVolumeDraft}
              onChange={(e) => setBgmVolumeDraft(Number(e.target.value))}
              className="w-full accent-[#22C55E]"
            />
          </div>

          <div className="flex justify-end md:col-span-2">
            <button
              type="button"
              disabled={isSavingBgm}
              onClick={() => void handleSaveBgmSettings()}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[#0F1712] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#1C2A21] disabled:opacity-50"
            >
              {bgmSavedNotice ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#22C55E]" />
                  Saved
                </>
              ) : (
                'Save Audio'
              )}
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-[#E6EBE8] pt-3 text-xs">
          <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-[#111827]">
            <input
              type="checkbox"
              checked={autoTrimSilenceDraft}
              onChange={(e) => setAutoTrimSilenceDraft(e.target.checked)}
              className="accent-[#22C55E]"
            />
            Smart Silence Trim (FFmpeg pause removal + timestamp sync)
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-[#111827]">
            <input
              type="checkbox"
              checked={studioVoiceEqDraft}
              onChange={(e) => setStudioVoiceEqDraft(e.target.checked)}
              className="accent-[#22C55E]"
            />
            Studio Voice EQ (80Hz highpass + broadcast compressor)
          </label>
        </div>
      </div>

      <JobProgressPanel />

      {(project.characters.length > 0 || project.suggestedMetadata) && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {project.characters.length > 0 && (
            <div className="rounded-2xl border border-[#E6EBE8] bg-white p-5 shadow-sm">
              <div className="mb-3 flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#DCEADF] text-[#15803D]">
                  <Users className="h-4 w-4" />
                </span>
                <h3 className="text-sm font-semibold text-[#111827]">
                  Character Consistency Sheet ({project.characters.length})
                </h3>
              </div>
              <div className="space-y-2.5">
                {project.characters.map((char) => (
                  <div
                    key={char.id}
                    className="rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] p-3 text-xs"
                  >
                    <p className="font-semibold text-[#111827]">
                      {char.name}{' '}
                      <span className="font-mono text-[11px] text-[#6B7280]">({char.id})</span>
                    </p>
                    <p className="mt-1 text-[#6B7280]">{char.visualDescription}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {project.suggestedMetadata && (
            <div className="rounded-2xl border border-[#C8DEC9] bg-[#DCEADF] p-5 shadow-sm">
              <h3 className="mb-2 text-sm font-semibold text-[#111827]">
                AI Suggested Publish Metadata
              </h3>
              <p className="text-xs font-semibold text-[#15803D]">
                {project.suggestedMetadata.title}
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#111827]/85">
                {project.suggestedMetadata.description}
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {project.suggestedMetadata.hashtags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] font-medium text-[#15803D]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {studioMode === 'storyboard' && (
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Film className="h-4 w-4 text-[#15803D]" />
            <h2 className="text-sm font-semibold text-[#111827]">
              Storyboard Scenes ({scenes.length})
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              setNewSceneNarration('');
              setNewScenePrompt('');
              setNewSceneMotion('zoom_in');
              setNewSceneDuration(4);
              setAddSceneModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0F1712] px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1C2A21]"
          >
            <Plus className="h-3.5 w-3.5 text-[#22C55E]" />
            Add New Scene
          </button>
        </div>

        {scenes.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#E6EBE8] bg-white p-10 text-center text-sm text-[#6B7280]">
            {project.status === 'ANALYZING'
              ? 'LLM Script Analyzer is breaking your script into scenes...'
              : 'No scenes yet. Click "Analyze Script" or "Add New Scene" to begin.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {scenes.map((scene, idx) => (
              <SceneCard
                key={scene.id}
                scene={scene}
                aspectRatio={project.aspectRatio}
                activeVisualJob={activeVisualBySceneId[scene.id]}
                activeAudioJob={activeAudioBySceneId[scene.id]}
                failedJob={failedJobBySceneId[scene.id]}
                canMoveUp={idx > 0}
                canMoveDown={idx < scenes.length - 1}
                onMoveUp={async () => {
                  if (idx <= 0) return;
                  const ids = scenes.map((s) => s.id);
                  [ids[idx - 1], ids[idx]] = [ids[idx]!, ids[idx - 1]!];
                  await reorderScenes({
                    projectId: project.id,
                    orderedSceneIds: ids,
                  }).unwrap();
                }}
                onMoveDown={async () => {
                  if (idx >= scenes.length - 1) return;
                  const ids = scenes.map((s) => s.id);
                  [ids[idx], ids[idx + 1]] = [ids[idx + 1]!, ids[idx]!];
                  await reorderScenes({
                    projectId: project.id,
                    orderedSceneIds: ids,
                  }).unwrap();
                }}
              />
            ))}
          </div>
        )}
      </div>
      )}

      <ThumbnailCard
        project={project}
        scenes={scenes}
        isGeneratingSocket={Object.values(liveProgressByJobId).some(
          (j) =>
            j.projectId === project.id &&
            j.jobType === 'THUMBNAIL' &&
            (j.status === 'QUEUED' || j.status === 'ACTIVE'),
        )}
      />

      <div ref={publishSectionRef} id="publish-section">
        <PublishQueue project={project} initialLogs={publishLogs} />
      </div>

      {/* Edit Project Modal */}
      {editProjectModalOpen && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center bg-[#0B120D]/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xl rounded-2xl border border-[#E6EBE8] bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#111827]">
                Edit Project Settings
              </h3>
              <button
                type="button"
                onClick={() => setEditProjectModalOpen(false)}
                className="rounded-lg p-1 text-gray-400 hover:bg-gray-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={async (e: FormEvent) => {
                e.preventDefault();
                await updateProject({
                  id: project.id,
                  body: {
                    title: editTitle.trim(),
                    stylePreset: editStylePreset,
                    aspectRatio: editAspectRatio,
                    voiceSpeed: editVoiceSpeed,
                    rawScript: editRawScript.trim(),
                  },
                }).unwrap();
                dispatch(pushToast({ title: 'Project updated', variant: 'success' }));
                setEditProjectModalOpen(false);
              }}
              className="space-y-4 text-xs"
            >
              <div>
                <label className="mb-1 block text-[10px] font-semibold uppercase text-[#6B7280]">
                  Project Title
                </label>
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-3 py-2 text-[#111827]"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[10px] font-semibold uppercase text-[#6B7280]">
                    Style Preset
                  </label>
                  <select
                    value={editStylePreset}
                    onChange={(e) => setEditStylePreset(e.target.value)}
                    className="w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-2.5 py-2 text-[#111827]"
                  >
                    {OPUSCAR_STYLES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[10px] font-semibold uppercase text-[#6B7280]">
                    Aspect Ratio
                  </label>
                  <select
                    value={editAspectRatio}
                    onChange={(e) => setEditAspectRatio(e.target.value as AspectRatio)}
                    className="w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-2.5 py-2 text-[#111827]"
                  >
                    {ASPECT_RATIOS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[10px] font-semibold uppercase text-[#6B7280]">
                    Voice Speed
                  </label>
                  <select
                    value={editVoiceSpeed}
                    onChange={(e) => setEditVoiceSpeed(e.target.value)}
                    className="w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-2.5 py-2 text-[#111827]"
                  >
                    {['-15%', '-5%', '+0%', '+5%', '+12%', '+20%'].map((spd) => (
                      <option key={spd} value={spd}>
                        {spd}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[10px] font-semibold uppercase text-[#6B7280]">
                  Raw Script
                </label>
                <textarea
                  rows={5}
                  required
                  value={editRawScript}
                  onChange={(e) => setEditRawScript(e.target.value)}
                  className="w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-3 py-2 text-[#111827]"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditProjectModalOpen(false)}
                  className="rounded-full border border-[#E6EBE8] bg-[#F5F7F6] px-4 py-2 font-semibold text-[#111827]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-full bg-[#0F1712] px-5 py-2 font-semibold text-white hover:bg-[#1C2A21]"
                >
                  Save Project
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Scene Modal */}
      {addSceneModalOpen && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center bg-[#0B120D]/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-[#E6EBE8] bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#111827]">
                Add Custom Scene
              </h3>
              <button
                type="button"
                onClick={() => setAddSceneModalOpen(false)}
                className="rounded-lg p-1 text-gray-400 hover:bg-gray-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={async (e: FormEvent) => {
                e.preventDefault();
                await createScene({
                  projectId: project.id,
                  body: {
                    narrationText: newSceneNarration.trim(),
                    visualPrompt: newScenePrompt.trim(),
                    cameraMotion: newSceneMotion,
                    estimatedDurationSec: newSceneDuration,
                  },
                }).unwrap();
                dispatch(
                  pushToast({
                    title: 'New scene added to storyboard',
                    variant: 'success',
                  }),
                );
                setAddSceneModalOpen(false);
              }}
              className="space-y-4 text-xs"
            >
              <div>
                <label className="mb-1 block text-[10px] font-semibold uppercase text-[#6B7280]">
                  Narration / Subtitle Text
                </label>
                <textarea
                  rows={3}
                  required
                  value={newSceneNarration}
                  onChange={(e) => setNewSceneNarration(e.target.value)}
                  placeholder="What the narrator says in this scene..."
                  className="w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-3 py-2 text-[#111827]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-semibold uppercase text-[#6B7280]">
                  Visual Description Prompt
                </label>
                <textarea
                  rows={3}
                  required
                  value={newScenePrompt}
                  onChange={(e) => setNewScenePrompt(e.target.value)}
                  placeholder="Describe the scene image or stock video subject..."
                  className="w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-3 py-2 text-[#111827]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[10px] font-semibold uppercase text-[#6B7280]">
                    Camera Motion
                  </label>
                  <select
                    value={newSceneMotion}
                    onChange={(e) => setNewSceneMotion(e.target.value as CameraMotion)}
                    className="w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-3 py-2 text-[#111827]"
                  >
                    {CAMERA_MOTIONS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-semibold uppercase text-[#6B7280]">
                    Estimated Duration (sec)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={newSceneDuration}
                    onChange={(e) => setNewSceneDuration(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-3 py-2 text-[#111827]"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAddSceneModalOpen(false)}
                  className="rounded-full border border-[#E6EBE8] bg-[#F5F7F6] px-4 py-2 font-semibold text-[#111827]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreatingScene}
                  className="rounded-full bg-[#0F1712] px-5 py-2 font-semibold text-white hover:bg-[#1C2A21] disabled:opacity-50"
                >
                  {isCreatingScene ? 'Adding...' : 'Add Scene'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <AssetPickerModal
        open={bgmPickerOpen}
        title="Pick or Upload Custom BGM Audio"
        allowedCategories={['audio']}
        onSelect={(asset) => {
          setBgmUrlDraft(asset.mediaUrl);
          setBgmPickerOpen(false);
          dispatch(
            pushToast({
              title: `Selected BGM "${asset.name}"`,
              message: 'Click Save Audio to apply to project mix.',
              variant: 'info',
            }),
          );
        }}
        onClose={() => setBgmPickerOpen(false)}
      />

      <ConfirmModal
        open={confirmDeleteProjectOpen}
        title={`Delete "${project.title}"?`}
        description="This permanently removes this video project, all scenes, voiceovers, renders, and publish logs."
        isLoading={isDeletingProject}
        onCancel={() => setConfirmDeleteProjectOpen(false)}
        onConfirm={async () => {
          await deleteProject(project.id).unwrap();
          dispatch(
            pushToast({
              title: 'Project deleted',
              message: project.title,
              variant: 'info',
            }),
          );
          dispatch(setActiveProjectId(null));
          dispatch(setActiveView('dashboard'));
          setConfirmDeleteProjectOpen(false);
        }}
      />
    </div>
  );
}
