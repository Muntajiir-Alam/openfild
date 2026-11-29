import {
  AspectRatio,
  CAMERA_MOTIONS,
  CameraMotion,
  JobProgressPayload,
  SceneDTO,
} from '@studio/shared-types';
import { AlertCircle, Check, ImageIcon, Mic, RefreshCw, Save, Volume2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  useRegenerateSceneAudioMutation,
  useRegenerateSceneVisualMutation,
  useUpdateSceneMutation,
} from '../scenesApi';

interface SceneCardProps {
  scene: SceneDTO;
  aspectRatio: AspectRatio;
  activeVisualJob?: JobProgressPayload;
  activeAudioJob?: JobProgressPayload;
  failedJob?: JobProgressPayload;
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
}: SceneCardProps) {
  const [updateScene, { isLoading: isSaving }] = useUpdateSceneMutation();
  const [regenerateSceneAudio, { isLoading: isRegeneratingAudio }] =
    useRegenerateSceneAudioMutation();
  const [regenerateSceneVisual, { isLoading: isRegeneratingVisual }] =
    useRegenerateSceneVisualMutation();

  const [visualPrompt, setVisualPrompt] = useState(scene.visualPrompt);
  const [narrationText, setNarrationText] = useState(scene.narrationText);
  const [cameraMotion, setCameraMotion] = useState<CameraMotion>(scene.cameraMotion);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setVisualPrompt(scene.visualPrompt);
    setNarrationText(scene.narrationText);
    setCameraMotion(scene.cameraMotion);
  }, [scene.visualPrompt, scene.narrationText, scene.cameraMotion]);

  const isDirty =
    visualPrompt !== scene.visualPrompt ||
    narrationText !== scene.narrationText ||
    cameraMotion !== scene.cameraMotion;

  const handleSavePrompt = async () => {
    await updateScene({
      sceneId: scene.id,
      projectId: scene.projectId,
      body: {
        visualPrompt,
        narrationText,
        cameraMotion,
        regenerate: false,
      },
    }).unwrap();

    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleRegenerateVisual = async () => {
    await regenerateSceneVisual({
      sceneId: scene.id,
      projectId: scene.projectId,
      visualPrompt,
    }).unwrap();
  };

  const handleRegenerateAudio = async () => {
    await regenerateSceneAudio({
      sceneId: scene.id,
      projectId: scene.projectId,
    }).unwrap();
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

  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-[#E6EBE8] bg-white shadow-sm">
      <div className="flex items-center justify-between gap-2 border-b border-[#E6EBE8] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-[#0D1710] px-2.5 py-0.5 text-xs font-semibold text-white">
            Scene #{scene.orderIndex}
          </span>
          {durationBadgeText && (
            <span className="rounded-md bg-[#F5F7F6] px-2 py-0.5 font-mono text-[11px] font-medium text-[#6B7280]">
              {durationBadgeText}
            </span>
          )}
          {scene.mood && (
            <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[11px] font-semibold text-[#92400E]">
              {scene.mood}
            </span>
          )}
        </div>
        <span
          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${SCENE_STATUS_STYLES[scene.status]}`}
        >
          {scene.status}
        </span>
      </div>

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
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#EF4444] px-2.5 py-1 text-[10px] font-semibold text-white transition hover:bg-red-600 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#EF4444]"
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
              {activeVisualJob?.message && (
                <span className="text-[11px] text-gray-400">
                  {activeVisualJob.message}
                </span>
              )}
            </div>
          ) : scene.mediaUrl ? (
            <img
              src={scene.mediaUrl}
              alt={`Scene ${scene.orderIndex}`}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-1 px-4 text-center text-xs text-gray-400">
              <ImageIcon className="h-6 w-6 text-gray-500" />
              <span>Awaiting visual generation</span>
              {scene.characterSheetIds.length > 0 && (
                <span className="text-[11px] text-gray-500">
                  Characters: {scene.characterSheetIds.join(', ')}
                </span>
              )}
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
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
              <Volume2 className="h-3.5 w-3.5 text-[#15803D]" />
              Voiceover Audio
            </span>
            <button
              type="button"
              title="Regenerate Audio"
              disabled={isRegeneratingAudio || isAudioGenerating}
              onClick={() => void handleRegenerateAudio()}
              className="inline-flex items-center gap-1 rounded-full border border-[#E6EBE8] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#111827] transition hover:bg-[#DCEADF] hover:text-[#15803D] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Mic
                className={`h-3 w-3 ${isRegeneratingAudio || isAudioGenerating ? 'animate-pulse text-[#22C55E]' : ''}`}
              />
              {isAudioGenerating ? 'Synthesizing...' : 'Regenerate Audio'}
            </button>
          </div>
          {scene.audioUrl ? (
            <audio controls src={scene.audioUrl} className="h-9 w-full" preload="metadata" />
          ) : (
            <p className="text-[11px] text-[#6B7280]">
              No voiceover generated yet. Click &quot;Generate All Audio&quot; or regenerate this scene.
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
                Save Prompt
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
    </div>
  );
}
