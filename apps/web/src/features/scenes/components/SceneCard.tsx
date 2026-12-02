import {
  AspectRatio,
  CAMERA_MOTIONS,
  CameraMotion,
  JobProgressPayload,
  MediaAssetDTO,
  SceneDTO,
} from '@studio/shared-types';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Film,
  FolderOpen,
  Globe,
  ImageIcon,
  Loader2,
  Mic,
  RefreshCw,
  Save,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { ChangeEvent, useEffect, useState } from 'react';
import { useAppDispatch } from '@/app/store';
import { VoiceSelector } from '@/features/audio/components/VoiceSelector';
import { AssetPickerModal } from '@/features/vault/components/AssetPickerModal';
import { ConfirmModal } from '@/shared/ui/ConfirmModal';
import { pushToast } from '@/shared/ui/toastSlice';
import {
  useAssignMediaToSceneMutation,
  useAttachAudioToSceneMutation,
  useAttachMediaToSceneMutation,
  useDeleteSceneMutation,
  useDeleteSceneTakeMutation,
  useDuplicateSceneMutation,
  useRegenerateSceneAudioMutation,
  useRegenerateSceneVisualMutation,
  useSelectSceneTakeMutation,
  useUpdateSceneMutation,
} from '../scenesApi';
import { VideoCrawlerModal } from './VideoCrawlerModal';

interface SceneCardProps {
  scene: SceneDTO;
  aspectRatio: AspectRatio;
  activeVisualJob?: JobProgressPayload;
  activeAudioJob?: JobProgressPayload;
  failedJob?: JobProgressPayload;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
}

const SCENE_STATUS_STYLES: Record<SceneDTO['status'], string> = {
  PENDING: 'bg-gray-100 text-gray-700 border-[#E6EBE8]',
  AUDIO_READY: 'bg-[#FEF3C7] text-[#92400E] border-amber-200',
  MEDIA_READY: 'bg-[#DCEADF] text-[#15803D] border-[#C8DEC9]',
  FAILED: 'bg-red-50 text-[#EF4444] border-red-200',
};

export function SceneCard({
  scene,
  aspectRatio,
  activeVisualJob,
  activeAudioJob,
  failedJob,
  canMoveUp = false,
  canMoveDown = false,
  onMoveUp,
  onMoveDown,
}: SceneCardProps) {
  const dispatch = useAppDispatch();
  const [updateScene, { isLoading: isSaving }] = useUpdateSceneMutation();
  const [regenerateSceneAudio, { isLoading: isRegeneratingAudio }] =
    useRegenerateSceneAudioMutation();
  const [regenerateSceneVisual, { isLoading: isRegeneratingVisual }] =
    useRegenerateSceneVisualMutation();
  const [attachMedia, { isLoading: isUploadingMedia }] =
    useAttachMediaToSceneMutation();
  const [attachAudio, { isLoading: isUploadingAudio }] =
    useAttachAudioToSceneMutation();
  const [assignMedia] = useAssignMediaToSceneMutation();
  const [selectTake] = useSelectSceneTakeMutation();
  const [deleteTake] = useDeleteSceneTakeMutation();
  const [duplicateScene, { isLoading: isDuplicating }] =
    useDuplicateSceneMutation();
  const [deleteScene, { isLoading: isDeleting }] = useDeleteSceneMutation();

  const [visualPrompt, setVisualPrompt] = useState(scene.visualPrompt);
  const [narrationText, setNarrationText] = useState(scene.narrationText);
  const [cameraMotion, setCameraMotion] = useState<CameraMotion>(scene.cameraMotion);
  const [voiceIdOverride, setVoiceIdOverride] = useState<string>(
    scene.voiceIdOverride ?? '',
  );
  const [savedNotice, setSavedNotice] = useState(false);

  const [assetPickerOpen, setAssetPickerOpen] = useState(false);
  const [videoCrawlerOpen, setVideoCrawlerOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  useEffect(() => {
    setVisualPrompt(scene.visualPrompt);
    setNarrationText(scene.narrationText);
    setCameraMotion(scene.cameraMotion);
    setVoiceIdOverride(scene.voiceIdOverride ?? '');
  }, [
    scene.visualPrompt,
    scene.narrationText,
    scene.cameraMotion,
    scene.voiceIdOverride,
  ]);

  const isDirty =
    visualPrompt !== scene.visualPrompt ||
    narrationText !== scene.narrationText ||
    cameraMotion !== scene.cameraMotion ||
    voiceIdOverride !== (scene.voiceIdOverride ?? '');

  const handleSavePrompt = async () => {
    try {
      await updateScene({
        sceneId: scene.id,
        projectId: scene.projectId,
        body: {
          visualPrompt,
          narrationText,
          cameraMotion,
          voiceIdOverride: voiceIdOverride.trim() || null,
          regenerate: false,
        },
      }).unwrap();

      setSavedNotice(true);
      dispatch(
        pushToast({
          title: `Scene #${scene.orderIndex} saved`,
          variant: 'success',
        }),
      );
      setTimeout(() => setSavedNotice(false), 1800);
    } catch {
      dispatch(
        pushToast({
          title: 'Failed to save scene changes',
          variant: 'error',
        }),
      );
    }
  };

  const handleRegenerateVisual = async () => {
    await regenerateSceneVisual({
      sceneId: scene.id,
      projectId: scene.projectId,
      visualPrompt,
    }).unwrap();
  };

  const handleRegenerateAudio = async () => {
    if (voiceIdOverride !== (scene.voiceIdOverride ?? '') || narrationText !== scene.narrationText) {
      await updateScene({
        sceneId: scene.id,
        projectId: scene.projectId,
        body: {
          narrationText,
          voiceIdOverride: voiceIdOverride.trim() || null,
          regenerate: false,
        },
      }).unwrap();
    }
    await regenerateSceneAudio({
      sceneId: scene.id,
      projectId: scene.projectId,
    }).unwrap();
  };

  const handleLocalVisualUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      await attachMedia({
        sceneId: scene.id,
        projectId: scene.projectId,
        file,
      }).unwrap();
      dispatch(
        pushToast({
          title: `Uploaded media for Scene #${scene.orderIndex}`,
          variant: 'success',
        }),
      );
    } catch {
      dispatch(
        pushToast({
          title: 'Media upload failed',
          message: 'Use PNG, JPG, WebP, MP4, or WebM under 100MB.',
          variant: 'error',
        }),
      );
    }
  };

  const handleLocalAudioUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      await attachAudio({
        sceneId: scene.id,
        projectId: scene.projectId,
        file,
      }).unwrap();
      dispatch(
        pushToast({
          title: `Custom voiceover uploaded for Scene #${scene.orderIndex}`,
          variant: 'success',
        }),
      );
    } catch {
      dispatch(
        pushToast({
          title: 'Audio upload failed',
          message: 'Use MP3, WAV, M4A, or OGG audio.',
          variant: 'error',
        }),
      );
    }
  };

  const handlePickVaultAsset = async (asset: MediaAssetDTO) => {
    await assignMedia({
      sceneId: scene.id,
      projectId: scene.projectId,
      mediaUrl: asset.mediaUrl,
      mediaType: asset.category === 'video' ? 'video' : 'image',
      label: asset.name,
    }).unwrap();
    dispatch(
      pushToast({
        title: `Assigned "${asset.name}" to Scene #${scene.orderIndex}`,
        variant: 'success',
      }),
    );
    setAssetPickerOpen(false);
  };

  const isVisualGenerating = Boolean(
    activeVisualJob &&
      (activeVisualJob.status === 'QUEUED' || activeVisualJob.status === 'ACTIVE'),
  );
  const isAudioGenerating = Boolean(
    activeAudioJob &&
      (activeAudioJob.status === 'QUEUED' || activeAudioJob.status === 'ACTIVE'),
  );

  const hasFailure =
    scene.status === 'FAILED' || Boolean(failedJob && failedJob.status === 'FAILED');
  const failureReason =
    failedJob?.errorLog || failedJob?.message || 'Scene generation failed';

  const handleRetryScene = async () => {
    const tasks: Array<Promise<unknown>> = [];
    if (!scene.audioUrl || failedJob?.jobType === 'TTS') {
      tasks.push(handleRegenerateAudio());
    }
    if (!scene.mediaUrl || failedJob?.jobType !== 'TTS') {
      tasks.push(handleRegenerateVisual());
    }
    await Promise.all(tasks);
  };

  const durationBadgeText = scene.durationMs
    ? `${(scene.durationMs / 1000).toFixed(1)}s`
    : scene.estimatedDurationSec
      ? `~${scene.estimatedDurationSec}s`
      : null;

  const aspectContainerClass =
    aspectRatio === '9:16'
      ? 'aspect-[9/16] max-h-80 mx-auto'
      : 'aspect-video w-full';

  const takes = scene.takes ?? [];

  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-[#E6EBE8] bg-white shadow-sm">
      {/* Top Header with Reorder / Duplicate / Delete controls */}
      <div className="flex items-center justify-between gap-2 border-b border-[#E6EBE8] px-4 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-lg bg-[#0D1710] px-2.5 py-0.5 text-xs font-semibold text-white">
            Scene #{scene.orderIndex}
          </span>
          {durationBadgeText && (
            <span className="rounded-md bg-[#F5F7F6] px-2 py-0.5 font-mono text-[11px] font-medium text-[#6B7280]">
              {durationBadgeText}
            </span>
          )}
          {scene.mediaType === 'video' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#0D1710] px-2 py-0.5 text-[10px] font-semibold text-[#22C55E]">
              <Film className="h-2.5 w-2.5" />
              MP4
            </span>
          )}
        </div>

        <div className="flex items-center gap-1">
          {onMoveUp && (
            <button
              type="button"
              disabled={!canMoveUp}
              onClick={onMoveUp}
              title="Move scene earlier"
              className="rounded-lg p-1 text-gray-500 hover:bg-[#F5F7F6] hover:text-[#111827] disabled:opacity-30"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
          )}
          {onMoveDown && (
            <button
              type="button"
              disabled={!canMoveDown}
              onClick={onMoveDown}
              title="Move scene later"
              className="rounded-lg p-1 text-gray-500 hover:bg-[#F5F7F6] hover:text-[#111827] disabled:opacity-30"
            >
              <ArrowDown className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            disabled={isDuplicating}
            onClick={async () => {
              await duplicateScene({
                sceneId: scene.id,
                projectId: scene.projectId,
              }).unwrap();
              dispatch(pushToast({ title: 'Scene duplicated', variant: 'success' }));
            }}
            title="Duplicate scene"
            className="rounded-lg p-1 text-gray-500 hover:bg-[#F5F7F6] hover:text-[#111827]"
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setConfirmDeleteOpen(true)}
            title="Delete scene"
            className="rounded-lg p-1 text-[#EF4444] hover:bg-red-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
          <span
            className={`ml-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${SCENE_STATUS_STYLES[scene.status]}`}
          >
            {scene.status}
          </span>
        </div>
      </div>

      {/* Media Stage */}
      <div className="w-full bg-[#F5F7F6] p-3">
        {hasFailure && (
          <div
            role="alert"
            className="mb-2.5 flex items-center justify-between gap-2 rounded-xl border border-[#EF4444]/40 bg-red-50 px-3 py-2 text-[11px] text-[#EF4444]"
          >
            <div className="flex min-w-0 items-center gap-1.5">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate font-medium" title={failureReason}>
                {failureReason}
              </span>
            </div>
            <button
              type="button"
              disabled={isRegeneratingVisual || isRegeneratingAudio}
              onClick={() => void handleRetryScene()}
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#EF4444] px-2.5 py-1 text-[10px] font-semibold text-white transition hover:bg-red-600 disabled:opacity-50"
            >
              <RefreshCw className="h-3 w-3" />
              Retry Scene
            </button>
          </div>
        )}

        <div
          className={`relative overflow-hidden rounded-xl border border-[#E6EBE8] bg-[#0D1710] ${aspectContainerClass}`}
        >
          {isVisualGenerating ? (
            <div className="flex h-full w-full animate-pulse flex-col items-center justify-center gap-2 bg-[#0D1710] p-4 text-center">
              <ImageIcon className="h-7 w-7 text-[#22C55E]" />
              <span className="text-xs font-medium text-white">
                Generating visual ({activeVisualJob?.progress ?? 0}%)...
              </span>
            </div>
          ) : scene.mediaUrl ? (
            scene.mediaType === 'video' ? (
              <video
                src={scene.mediaUrl}
                controls
                muted
                loop
                playsInline
                className="h-full w-full object-cover"
              />
            ) : (
              <img
                src={scene.mediaUrl}
                alt={`Scene ${scene.orderIndex}`}
                className="h-full w-full object-cover"
              />
            )
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-1 px-4 text-center text-xs text-gray-400">
              <ImageIcon className="h-6 w-6 text-gray-500" />
              <span>Awaiting visual or video</span>
            </div>
          )}

          {isVisualGenerating && activeVisualJob && (
            <div className="absolute inset-x-0 bottom-0 bg-[#0D1710]/90 px-3 py-2 backdrop-blur-sm">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full bg-[#22C55E] transition-all duration-300"
                  style={{ width: `${activeVisualJob.progress}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Media Controls Bar: Upload Local | Asset Vault | Free Video Crawler */}
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <label className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#E6EBE8] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#111827] hover:border-[#22C55E] hover:bg-[#DCEADF]/50">
            {isUploadingMedia ? (
              <Loader2 className="h-3 w-3 animate-spin text-[#22C55E]" />
            ) : (
              <Upload className="h-3 w-3 text-[#15803D]" />
            )}
            <span>Upload Media</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,video/mp4,video/webm"
              onChange={(e) => void handleLocalVisualUpload(e)}
              className="hidden"
            />
          </label>

          <button
            type="button"
            onClick={() => setAssetPickerOpen(true)}
            className="inline-flex items-center gap-1 rounded-full border border-[#E6EBE8] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#111827] hover:border-[#22C55E] hover:bg-[#DCEADF]/50"
          >
            <FolderOpen className="h-3 w-3 text-[#15803D]" />
            Vault Assets
          </button>

          <button
            type="button"
            onClick={() => setVideoCrawlerOpen(true)}
            className="inline-flex items-center gap-1 rounded-full border border-[#C8DEC9] bg-[#DCEADF] px-2.5 py-1 text-[11px] font-semibold text-[#15803D] hover:bg-[#cde0d1]"
          >
            <Globe className="h-3 w-3" />
            Free Video / MP4
          </button>
        </div>

        {/* Scene Takes Strip */}
        {takes.length > 0 && (
          <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-1">
            {takes.slice(0, 6).map((take) => {
              const isSelected = scene.mediaUrl === take.url;
              return (
                <div
                  key={take.id}
                  className={`group relative h-11 w-11 shrink-0 overflow-hidden rounded-lg border-2 ${
                    isSelected ? 'border-[#22C55E]' : 'border-transparent'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() =>
                      void selectTake({
                        sceneId: scene.id,
                        projectId: scene.projectId,
                        takeId: take.id,
                      })
                    }
                    className="h-full w-full bg-[#0D1710]"
                    title={`Select take (${take.mediaType})`}
                  >
                    {take.mediaType === 'video' ? (
                      <video
                        src={take.url}
                        muted
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <img
                        src={take.url}
                        alt="Take thumbnail"
                        className="h-full w-full object-cover"
                      />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void deleteTake({
                        sceneId: scene.id,
                        projectId: scene.projectId,
                        takeId: take.id,
                      })
                    }
                    title="Delete take"
                    className="absolute right-0.5 top-0.5 hidden rounded-full bg-black/80 p-0.5 text-white hover:bg-red-600 group-hover:block"
                  >
                    <X className="h-2.5 w-2.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Form Controls */}
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
              <Volume2 className="h-3.5 w-3.5 text-[#15803D]" />
              Voiceover
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <label className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#E6EBE8] bg-white px-2.5 py-1 text-[10px] font-semibold text-[#111827] hover:border-[#22C55E]">
                {isUploadingAudio ? (
                  <Loader2 className="h-3 w-3 animate-spin text-[#22C55E]" />
                ) : (
                  <Upload className="h-3 w-3 text-[#15803D]" />
                )}
                <span>Upload Audio</span>
                <input
                  type="file"
                  accept="audio/mpeg,audio/wav,audio/mp4,audio/ogg"
                  onChange={(e) => void handleLocalAudioUpload(e)}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                disabled={isRegeneratingAudio || isAudioGenerating}
                onClick={() => void handleRegenerateAudio()}
                className="inline-flex items-center gap-1 rounded-full border border-[#E6EBE8] bg-white px-2.5 py-1 text-[10px] font-semibold text-[#111827] hover:bg-[#DCEADF] hover:text-[#15803D] disabled:opacity-50"
              >
                <Mic
                  className={`h-3 w-3 ${isRegeneratingAudio || isAudioGenerating ? 'animate-pulse text-[#22C55E]' : ''}`}
                />
                {isAudioGenerating ? 'Synthesizing...' : 'Regenerate'}
              </button>
            </div>
          </div>

          <VoiceSelector
            compact
            showPreview={Boolean(voiceIdOverride)}
            allowEmptyOption="Use Project Default Voice"
            value={voiceIdOverride}
            onChange={(val) => setVoiceIdOverride(val)}
          />

          {scene.audioUrl ? (
            <audio controls src={scene.audioUrl} className="h-9 w-full" preload="metadata" />
          ) : (
            <p className="text-[11px] text-[#6B7280]">
              No voiceover yet — generate AI audio or upload custom MP3/WAV above.
            </p>
          )}
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
            Narration
          </label>
          <textarea
            rows={2}
            value={narrationText}
            onChange={(e) => setNarrationText(e.target.value)}
            className="w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-3 py-2 text-xs leading-relaxed text-[#111827] focus:border-[#22C55E] focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
              Visual Prompt
            </label>
            {scene.seed !== null && (
              <span className="font-mono text-[10px] text-[#6B7280]">
                seed: {scene.seed}
              </span>
            )}
          </div>
          <textarea
            rows={3}
            value={visualPrompt}
            onChange={(e) => setVisualPrompt(e.target.value)}
            className="w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-3 py-2 text-xs leading-relaxed text-[#111827] focus:border-[#22C55E] focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
            Camera Motion
          </label>
          <select
            value={cameraMotion}
            onChange={(e) => setCameraMotion(e.target.value as CameraMotion)}
            className="w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-3 py-2 text-xs font-medium text-[#111827] focus:border-[#22C55E] focus:bg-white focus:outline-none"
          >
            {CAMERA_MOTIONS.map((motion) => (
              <option key={motion} value={motion}>
                {motion}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-auto flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={isSaving || !isDirty}
            onClick={() => void handleSavePrompt()}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E6EBE8] bg-[#F5F7F6] px-3.5 py-1.5 text-xs font-medium text-[#111827] transition hover:bg-[#DCEADF] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {savedNotice ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#15803D]" />
                Saved
              </>
            ) : (
              <>
                <Save className="h-3.5 w-3.5" />
                Save
              </>
            )}
          </button>

          <button
            type="button"
            disabled={isRegeneratingVisual || isVisualGenerating}
            onClick={() => void handleRegenerateVisual()}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0F1712] px-4 py-1.5 text-xs font-medium text-white transition hover:bg-[#1C2A21] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 text-[#22C55E] ${isRegeneratingVisual || isVisualGenerating ? 'animate-spin' : ''}`}
            />
            {isVisualGenerating ? 'Generating...' : 'Regenerate Visual'}
          </button>
        </div>
      </div>

      <AssetPickerModal
        open={assetPickerOpen}
        title={`Pick Asset for Scene #${scene.orderIndex}`}
        allowedCategories={['image', 'video']}
        onSelect={handlePickVaultAsset}
        onClose={() => setAssetPickerOpen(false)}
      />

      <VideoCrawlerModal
        open={videoCrawlerOpen}
        sceneId={scene.id}
        projectId={scene.projectId}
        aspectRatio={aspectRatio}
        initialQuery={visualPrompt || narrationText}
        onClose={() => setVideoCrawlerOpen(false)}
      />

      <ConfirmModal
        open={confirmDeleteOpen}
        title={`Delete Scene #${scene.orderIndex}?`}
        description="This will remove the scene from the storyboard and timeline permanently."
        isLoading={isDeleting}
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={async () => {
          await deleteScene({
            sceneId: scene.id,
            projectId: scene.projectId,
          }).unwrap();
          dispatch(
            pushToast({
              title: `Scene #${scene.orderIndex} deleted`,
              variant: 'info',
            }),
          );
          setConfirmDeleteOpen(false);
        }}
      />
    </div>
  );
}
