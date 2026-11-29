import {
  CAMERA_MOTIONS,
  CAPTION_POSITIONS,
  CLIP_TRANSITIONS,
  CameraMotion,
  CaptionPosition,
  ClipTransition,
  ProjectDTO,
  SceneDTO,
} from '@studio/shared-types';
import {
  Bot,
  Check,
  Mic,
  RefreshCw,
  Sliders,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/store';
import {
  useRegenerateSceneAudioMutation,
  useRegenerateSceneVisualMutation,
  useUpdateSceneMutation,
} from '@/features/scenes/scenesApi';
import { AgentCopilotPanel } from './AgentCopilotPanel';
import {
  updateAudioClip,
  updateCaptionStyle,
  updateVisualClip,
} from './timelineSlice';

interface TimelineInspectorPanelProps {
  project: ProjectDTO;
  scenes: SceneDTO[];
}

const HIGHLIGHT_SWATCHES = [
  { label: 'Gold', hex: '#FACC15' },
  { label: 'Emerald', hex: '#22C55E' },
  { label: 'White', hex: '#FFFFFF' },
  { label: 'Coral', hex: '#EF4444' },
];

export function TimelineInspectorPanel({
  project,
  scenes,
}: TimelineInspectorPanelProps) {
  const dispatch = useAppDispatch();
  const present = useAppSelector((state) => state.timeline.present);
  const selectedClipId = useAppSelector((state) => state.timeline.selectedClipId);

  const [activeTab, setActiveTab] = useState<'copilot' | 'inspector'>('copilot');

  const [updateScene, { isLoading: isSavingScene }] = useUpdateSceneMutation();
  const [regenerateVisual, { isLoading: isRegeneratingVisual }] =
    useRegenerateSceneVisualMutation();
  const [regenerateAudio, { isLoading: isRegeneratingAudio }] =
    useRegenerateSceneAudioMutation();

  const selectedVisual = present?.visualTrack.find(
    (v) => v.sceneId === selectedClipId,
  );
  const selectedAudio = present?.audioTrack.find(
    (a) => a.sceneId === selectedClipId,
  );
  const selectedDbScene = scenes.find((s) => s.id === selectedClipId);

  const [promptDraft, setPromptDraft] = useState('');
  const [narrationDraft, setNarrationDraft] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setPromptDraft(
      selectedVisual?.visualPrompt ?? selectedDbScene?.visualPrompt ?? '',
    );
    setNarrationDraft(
      selectedAudio?.narrationText ?? selectedDbScene?.narrationText ?? '',
    );
  }, [
    selectedClipId,
    selectedVisual?.visualPrompt,
    selectedDbScene?.visualPrompt,
    selectedAudio?.narrationText,
    selectedDbScene?.narrationText,
  ]);

  if (!present) return null;

  const fps = present.fps || 30;
  const clipDurationSec = selectedVisual
    ? Number((selectedVisual.durationInFrames / fps).toFixed(1))
    : 4;

  const handleSaveClipText = async () => {
    if (!selectedClipId) return;
    dispatch(
      updateVisualClip({
        sceneId: selectedClipId,
        visualPrompt: promptDraft,
      }),
    );
    dispatch(
      updateAudioClip({
        sceneId: selectedClipId,
        narrationText: narrationDraft,
      }),
    );
    await updateScene({
      sceneId: selectedClipId,
      projectId: project.id,
      body: {
        visualPrompt: promptDraft,
        narrationText: narrationDraft,
        cameraMotion: selectedVisual?.cameraMotion,
        regenerate: false,
      },
    }).unwrap();
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1600);
  };

  const handleRegenVisual = async () => {
    if (!selectedClipId) return;
    dispatch(
      updateVisualClip({
        sceneId: selectedClipId,
        visualPrompt: promptDraft,
      }),
    );
    await regenerateVisual({
      sceneId: selectedClipId,
      projectId: project.id,
      visualPrompt: promptDraft,
    }).unwrap();
  };

  const handleRegenAudio = async () => {
    if (!selectedClipId) return;
    if (selectedDbScene && narrationDraft !== selectedDbScene.narrationText) {
      await updateScene({
        sceneId: selectedClipId,
        projectId: project.id,
        body: { narrationText: narrationDraft, regenerate: false },
      }).unwrap();
    }
    await regenerateAudio({
      sceneId: selectedClipId,
      projectId: project.id,
    }).unwrap();
  };

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-[#E6EBE8] bg-white shadow-sm">
      {/* Tab Bar */}
      <div className="flex items-center gap-1 border-b border-[#E6EBE8] bg-[#F5F7F6] p-1.5">
        <button
          type="button"
          onClick={() => setActiveTab('copilot')}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
            activeTab === 'copilot'
              ? 'bg-[#0F1712] text-white shadow-sm'
              : 'text-[#6B7280] hover:text-[#111827]'
          }`}
        >
          <Bot className="h-3.5 w-3.5 text-[#22C55E]" />
          AI Edit Copilot
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('inspector')}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
            activeTab === 'inspector'
              ? 'bg-[#0F1712] text-white shadow-sm'
              : 'text-[#6B7280] hover:text-[#111827]'
          }`}
        >
          <Sliders className="h-3.5 w-3.5 text-[#22C55E]" />
          Clip Inspector
        </button>
      </div>

      {activeTab === 'copilot' ? (
        <AgentCopilotPanel project={project} />
      ) : (
        <div className="flex-1 space-y-4 overflow-y-auto p-4 text-xs">
          {!selectedVisual ? (
            <p className="py-6 text-center text-[#6B7280]">
              Click any scene clip on the timeline below to inspect and edit it.
            </p>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-[#0D1710] px-3 py-1 text-[11px] font-semibold text-white">
                  Scene #{selectedVisual.orderIndex}
                </span>
                <span className="rounded-full bg-[#DCEADF] px-2.5 py-0.5 text-[11px] font-semibold text-[#15803D]">
                  {clipDurationSec}s ({selectedVisual.durationInFrames}f)
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
                    Camera Motion
                  </label>
                  <select
                    value={selectedVisual.cameraMotion}
                    onChange={(e) =>
                      dispatch(
                        updateVisualClip({
                          sceneId: selectedVisual.sceneId,
                          cameraMotion: e.target.value as CameraMotion,
                        }),
                      )
                    }
                    className="w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-2.5 py-1.5 text-xs text-[#111827] focus:border-[#22C55E] focus:outline-none"
                  >
                    {CAMERA_MOTIONS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
                    Transition
                  </label>
                  <select
                    value={selectedVisual.transition}
                    onChange={(e) =>
                      dispatch(
                        updateVisualClip({
                          sceneId: selectedVisual.sceneId,
                          transition: e.target.value as ClipTransition,
                        }),
                      )
                    }
                    className="w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-2.5 py-1.5 text-xs text-[#111827] focus:border-[#22C55E] focus:outline-none"
                  >
                    {CLIP_TRANSITIONS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
                    Duration (Seconds)
                  </label>
                  <span className="font-mono text-[11px] font-semibold text-[#111827]">
                    {clipDurationSec}s
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={20}
                  step={0.2}
                  value={clipDurationSec}
                  onChange={(e) =>
                    dispatch(
                      updateVisualClip({
                        sceneId: selectedVisual.sceneId,
                        durationInFrames: Math.round(Number(e.target.value) * fps),
                      }),
                    )
                  }
                  className="w-full accent-[#22C55E]"
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
                    Visual Prompt
                  </label>
                  <button
                    type="button"
                    disabled={isRegeneratingVisual}
                    onClick={() => void handleRegenVisual()}
                    className="inline-flex items-center gap-1 rounded-full bg-[#0F1712] px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-[#1C2A21] disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`h-3 w-3 text-[#22C55E] ${isRegeneratingVisual ? 'animate-spin' : ''}`}
                    />
                    Regenerate Visual
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={promptDraft}
                  onChange={(e) => setPromptDraft(e.target.value)}
                  className="w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-2.5 py-2 text-xs text-[#111827] focus:border-[#22C55E] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
                    Narration &amp; Voiceover
                  </label>
                  <button
                    type="button"
                    disabled={isRegeneratingAudio}
                    onClick={() => void handleRegenAudio()}
                    className="inline-flex items-center gap-1 rounded-full bg-[#DCEADF] px-2.5 py-1 text-[10px] font-semibold text-[#15803D] hover:bg-[#cde0d1] disabled:opacity-50"
                  >
                    <Mic className="h-3 w-3" />
                    Regenerate Audio
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={narrationDraft}
                  onChange={(e) => setNarrationDraft(e.target.value)}
                  className="w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-2.5 py-2 text-xs text-[#111827] focus:border-[#22C55E] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={isSavingScene}
                  onClick={() => void handleSaveClipText()}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#0F1712] px-4 py-1.5 text-[11px] font-semibold text-white hover:bg-[#1C2A21]"
                >
                  {savedNotice ? (
                    <>
                      <Check className="h-3 w-3 text-[#22C55E]" />
                      Saved
                    </>
                  ) : (
                    'Save Clip Text'
                  )}
                </button>
              </div>

              {/* Global Caption Style Controls */}
              <div className="space-y-2.5 border-t border-[#E6EBE8] pt-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
                  Global Caption Style
                </p>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-[#6B7280]">Highlight</span>
                  <div className="flex items-center gap-1.5">
                    {HIGHLIGHT_SWATCHES.map((sw) => (
                      <button
                        key={sw.hex}
                        type="button"
                        title={sw.label}
                        onClick={() =>
                          dispatch(updateCaptionStyle({ highlightColor: sw.hex }))
                        }
                        className={`h-5 w-5 rounded-full border transition ${
                          present.captionTrack.style.highlightColor.toUpperCase() ===
                          sw.hex
                            ? 'border-[#111827] ring-2 ring-[#22C55E] ring-offset-1'
                            : 'border-gray-300'
                        }`}
                        style={{ backgroundColor: sw.hex }}
                      />
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={present.captionTrack.style.position}
                    onChange={(e) =>
                      dispatch(
                        updateCaptionStyle({
                          position: e.target.value as CaptionPosition,
                        }),
                      )
                    }
                    className="rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-2.5 py-1.5 text-xs text-[#111827]"
                  >
                    {CAPTION_POSITIONS.map((pos) => (
                      <option key={pos} value={pos}>
                        Position: {pos}
                      </option>
                    ))}
                  </select>

                  <select
                    value={present.captionTrack.style.wordsPerChunk}
                    onChange={(e) =>
                      dispatch(
                        updateCaptionStyle({
                          wordsPerChunk: Number(e.target.value),
                        }),
                      )
                    }
                    className="rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-2.5 py-1.5 text-xs text-[#111827]"
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {n} word{n > 1 ? 's' : ''}/chunk
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
