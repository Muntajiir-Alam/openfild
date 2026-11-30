import {
  CAMERA_MOTIONS,
  CAPTION_POSITIONS,
  CAPTION_TEMPLATE_IDS,
  CLIP_TRANSITIONS,
  CameraMotion,
  CaptionPosition,
  CaptionTemplateId,
  ClipKeyframe,
  ClipTransition,
  ProjectDTO,
  SceneDTO,
} from '@studio/shared-types';
import { CAPTION_TEMPLATES } from '@studio/video-engine/browser';
import {
  Bot,
  Check,
  Diamond,
  Lock,
  Mic,
  Plus,
  RefreshCw,
  Sliders,
  Sparkles,
  Trash2,
  Unlock,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/store';
import {
  useRegenerateSceneAudioMutation,
  useRegenerateSceneVisualMutation,
  useUpdateSceneMutation,
} from '@/features/scenes/scenesApi';
import { AgentCopilotPanel } from './AgentCopilotPanel';
import { VisualComposerModal } from './VisualComposerModal';
import {
  setCaptionTemplate,
  setClipKeyframes,
  setSelectedKeyframeOffset,
  toggleClipLock,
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
  const currentFrame = useAppSelector((state) => state.timeline.currentFrame);
  const selectedClipId = useAppSelector((state) => state.timeline.selectedClipId);
  const selectedKeyframeOffset = useAppSelector(
    (state) => state.timeline.selectedKeyframeOffset,
  );

  const [activeTab, setActiveTab] = useState<'copilot' | 'inspector'>('copilot');
  const [captionScope, setCaptionScope] = useState<'global' | 'scene'>('global');
  const [visualStudioOpen, setVisualStudioOpen] = useState(false);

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
  const selectedCaptionSeg = present?.captionTrack.segments.find(
    (c) => c.sceneId === selectedClipId,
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

  const keyframes: ClipKeyframe[] = selectedVisual?.keyframes ?? [];
  const activeKeyframe: ClipKeyframe | null =
    keyframes.find((k) => k.frameOffset === selectedKeyframeOffset) ??
    keyframes[0] ??
    null;

  const activeTemplateId: CaptionTemplateId =
    captionScope === 'scene'
      ? (selectedCaptionSeg?.captionTemplate ??
          present.captionTrack.style.captionTemplate ??
          'HORMOZI')
      : (present.captionTrack.style.captionTemplate ?? 'HORMOZI');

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

  const handleAddKeyframeAtPlayhead = () => {
    if (!selectedVisual) return;
    const rawOffset = currentFrame - selectedVisual.startFrame;
    const frameOffset = Math.max(
      0,
      Math.min(selectedVisual.durationInFrames - 1, Math.round(rawOffset)),
    );
    const existing = keyframes.find((k) => k.frameOffset === frameOffset);
    if (existing) {
      dispatch(setSelectedKeyframeOffset(existing.frameOffset));
      return;
    }
    const nextKf: ClipKeyframe = {
      frameOffset,
      scale: activeKeyframe?.scale ?? 1.0,
      x: activeKeyframe?.x ?? 0,
      y: activeKeyframe?.y ?? 0,
      opacity: activeKeyframe?.opacity ?? 1,
    };
    const nextList = [...keyframes, nextKf].sort(
      (a, b) => a.frameOffset - b.frameOffset,
    );
    dispatch(setClipKeyframes({ sceneId: selectedVisual.sceneId, keyframes: nextList }));
    dispatch(setSelectedKeyframeOffset(frameOffset));
  };

  const handleApplyPunchInPreset = () => {
    if (!selectedVisual) return;
    const midOffset = Math.min(
      Math.max(15, Math.round(selectedVisual.durationInFrames * 0.45)),
      Math.max(15, selectedVisual.durationInFrames - 5),
    );
    const preset: ClipKeyframe[] = [
      { frameOffset: 0, scale: 1.0, x: 0, y: 0, opacity: 1 },
      { frameOffset: midOffset, scale: 1.24, x: 0, y: -2, opacity: 1 },
    ];
    dispatch(setClipKeyframes({ sceneId: selectedVisual.sceneId, keyframes: preset }));
    dispatch(setSelectedKeyframeOffset(midOffset));
  };

  const updateActiveKeyframeField = (patch: Partial<ClipKeyframe>) => {
    if (!selectedVisual || !activeKeyframe) return;
    const updated = keyframes.map((k) =>
      k.frameOffset === activeKeyframe.frameOffset ? { ...k, ...patch } : k,
    );
    dispatch(setClipKeyframes({ sceneId: selectedVisual.sceneId, keyframes: updated }));
  };

  const removeActiveKeyframe = () => {
    if (!selectedVisual || !activeKeyframe) return;
    const remaining = keyframes.filter(
      (k) => k.frameOffset !== activeKeyframe.frameOffset,
    );
    dispatch(
      setClipKeyframes({ sceneId: selectedVisual.sceneId, keyframes: remaining }),
    );
    dispatch(setSelectedKeyframeOffset(remaining[0]?.frameOffset ?? null));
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
              {/* Scene Header + Manual Override Lock Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="rounded-full bg-[#0D1710] px-3 py-1 text-[11px] font-semibold text-white">
                    Scene #{selectedVisual.orderIndex}
                  </span>
                  <span className="rounded-full bg-[#DCEADF] px-2.5 py-0.5 text-[11px] font-semibold text-[#15803D]">
                    {clipDurationSec}s
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    dispatch(
                      toggleClipLock({
                        track: 'visuals',
                        id: selectedVisual.sceneId,
                      }),
                    )
                  }
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-semibold transition ${
                    selectedVisual.isLocked
                      ? 'border-[#22C55E] bg-[#0D1710] text-[#22C55E]'
                      : 'border-[#E6EBE8] bg-[#F5F7F6] text-[#6B7280] hover:text-[#111827]'
                  }`}
                >
                  {selectedVisual.isLocked ? (
                    <>
                      <Lock className="h-3 w-3" />
                      Locked from AI
                    </>
                  ) : (
                    <>
                      <Unlock className="h-3 w-3" />
                      AI Editable
                    </>
                  )}
                </button>
              </div>

              {(selectedVisual.manuallyEditedFields?.length ?? 0) > 0 && (
                <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[#C8DEC9] bg-[#DCEADF]/60 px-2.5 py-1.5 text-[10px] text-[#15803D]">
                  <span className="font-semibold">Manual overrides:</span>
                  {selectedVisual.manuallyEditedFields!.map((field) => (
                    <span
                      key={field}
                      className="rounded-full bg-white/85 px-2 py-0.5 font-mono text-[9px] font-semibold"
                    >
                      {field}
                    </span>
                  ))}
                </div>
              )}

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

              {/* Dual-Control Keyframe Animation */}
              <div className="space-y-2.5 rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] p-3">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#111827]">
                    <Diamond className="h-3 w-3 text-[#22C55E]" />
                    Keyframes ({keyframes.length})
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={handleApplyPunchInPreset}
                      className="rounded-full bg-[#DCEADF] px-2 py-0.5 text-[10px] font-semibold text-[#15803D] hover:bg-[#C8DEC9]"
                    >
                      Punch-In
                    </button>
                    <button
                      type="button"
                      onClick={handleAddKeyframeAtPlayhead}
                      className="inline-flex items-center gap-0.5 rounded-full bg-[#0F1712] px-2.5 py-0.5 text-[10px] font-semibold text-white hover:bg-[#1C2A21]"
                    >
                      <Plus className="h-2.5 w-2.5 text-[#22C55E]" />
                      @ Playhead
                    </button>
                  </div>
                </div>

                {keyframes.length === 0 ? (
                  <p className="text-[10px] text-[#6B7280]">
                    No keyframes yet — click <strong>Punch-In</strong> or <strong>@ Playhead</strong> (or ask Copilot) to animate Scale, Position &amp; Opacity.
                  </p>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {keyframes.map((kf) => {
                        const active =
                          activeKeyframe?.frameOffset === kf.frameOffset;
                        return (
                          <button
                            key={kf.frameOffset}
                            type="button"
                            onClick={() =>
                              dispatch(setSelectedKeyframeOffset(kf.frameOffset))
                            }
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold transition ${
                              active
                                ? 'bg-[#0F1712] text-[#22C55E] ring-1 ring-[#22C55E]'
                                : 'bg-white text-[#111827] border border-[#E6EBE8]'
                            }`}
                          >
                            ◆ {(kf.frameOffset / fps).toFixed(2)}s
                          </button>
                        );
                      })}
                    </div>

                    {activeKeyframe && (
                      <div className="space-y-2 border-t border-[#E6EBE8] pt-2">
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <div className="flex justify-between text-[10px] text-[#6B7280]">
                              <span>Scale</span>
                              <span className="font-mono font-semibold text-[#111827]">
                                {activeKeyframe.scale.toFixed(2)}x
                              </span>
                            </div>
                            <input
                              type="range"
                              min={0.5}
                              max={2.5}
                              step={0.05}
                              value={activeKeyframe.scale}
                              onChange={(e) =>
                                updateActiveKeyframeField({
                                  scale: Number(e.target.value),
                                })
                              }
                              className="w-full accent-[#22C55E]"
                            />
                          </div>

                          <div>
                            <div className="flex justify-between text-[10px] text-[#6B7280]">
                              <span>Opacity</span>
                              <span className="font-mono font-semibold text-[#111827]">
                                {Math.round(activeKeyframe.opacity * 100)}%
                              </span>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={1}
                              step={0.05}
                              value={activeKeyframe.opacity}
                              onChange={(e) =>
                                updateActiveKeyframeField({
                                  opacity: Number(e.target.value),
                                })
                              }
                              className="w-full accent-[#22C55E]"
                            />
                          </div>

                          <div>
                            <div className="flex justify-between text-[10px] text-[#6B7280]">
                              <span>Pos X</span>
                              <span className="font-mono font-semibold text-[#111827]">
                                {activeKeyframe.x}%
                              </span>
                            </div>
                            <input
                              type="range"
                              min={-40}
                              max={40}
                              step={1}
                              value={activeKeyframe.x}
                              onChange={(e) =>
                                updateActiveKeyframeField({
                                  x: Number(e.target.value),
                                })
                              }
                              className="w-full accent-[#22C55E]"
                            />
                          </div>

                          <div>
                            <div className="flex justify-between text-[10px] text-[#6B7280]">
                              <span>Pos Y</span>
                              <span className="font-mono font-semibold text-[#111827]">
                                {activeKeyframe.y}%
                              </span>
                            </div>
                            <input
                              type="range"
                              min={-40}
                              max={40}
                              step={1}
                              value={activeKeyframe.y}
                              onChange={(e) =>
                                updateActiveKeyframeField({
                                  y: Number(e.target.value),
                                })
                              }
                              className="w-full accent-[#22C55E]"
                            />
                          </div>
                        </div>

                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={removeActiveKeyframe}
                            className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#EF4444] hover:underline"
                          >
                            <Trash2 className="h-3 w-3" />
                            Delete Keyframe
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}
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
                {selectedDbScene && (
                  <button
                    type="button"
                    onClick={() => setVisualStudioOpen(true)}
                    className="mb-2 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#22C55E]/40 bg-[#0D1710] px-3 py-2 text-[11px] font-semibold text-[#22C55E] transition hover:bg-[#152019]"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Flow Visual &amp; Ingredients Studio (
                    {selectedDbScene.takes?.length ?? 0} takes)
                  </button>
                )}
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

              {/* Viral Caption Templates + Style Controls */}
              <div className="space-y-2.5 border-t border-[#E6EBE8] pt-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
                    Viral Caption Template
                  </p>
                  <div className="inline-flex rounded-full border border-[#E6EBE8] bg-[#F5F7F6] p-0.5 text-[10px]">
                    <button
                      type="button"
                      onClick={() => setCaptionScope('global')}
                      className={`rounded-full px-2 py-0.5 font-semibold ${
                        captionScope === 'global'
                          ? 'bg-[#0F1712] text-white'
                          : 'text-[#6B7280]'
                      }`}
                    >
                      Global
                    </button>
                    <button
                      type="button"
                      onClick={() => setCaptionScope('scene')}
                      className={`rounded-full px-2 py-0.5 font-semibold ${
                        captionScope === 'scene'
                          ? 'bg-[#0F1712] text-white'
                          : 'text-[#6B7280]'
                      }`}
                    >
                      Scene #{selectedVisual.orderIndex}
                    </button>
                  </div>
                </div>

                <select
                  value={activeTemplateId}
                  onChange={(e) =>
                    dispatch(
                      setCaptionTemplate({
                        templateId: e.target.value as CaptionTemplateId,
                        sceneId:
                          captionScope === 'scene'
                            ? selectedVisual.sceneId
                            : undefined,
                      }),
                    )
                  }
                  className="w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-2.5 py-1.5 text-xs font-semibold text-[#111827] focus:border-[#22C55E] focus:outline-none"
                >
                  {CAPTION_TEMPLATE_IDS.map((tplId) => (
                    <option key={tplId} value={tplId}>
                      {CAPTION_TEMPLATES[tplId].label}
                    </option>
                  ))}
                </select>

                {/* Live Mini Preview Chips */}
                <div className="grid grid-cols-2 gap-1.5">
                  {CAPTION_TEMPLATE_IDS.map((tplId) => {
                    const tpl = CAPTION_TEMPLATES[tplId];
                    const selected = activeTemplateId === tplId;
                    return (
                      <button
                        key={tplId}
                        type="button"
                        onClick={() =>
                          dispatch(
                            setCaptionTemplate({
                              templateId: tplId,
                              sceneId:
                                captionScope === 'scene'
                                  ? selectedVisual.sceneId
                                  : undefined,
                            }),
                          )
                        }
                        style={{ backgroundColor: tpl.previewBg }}
                        className={`rounded-xl border px-2.5 py-2 text-left transition ${
                          selected
                            ? 'border-[#22C55E] ring-2 ring-[#22C55E]/40'
                            : 'border-white/10 hover:border-white/30'
                        }`}
                      >
                        <p className="text-[10px] font-bold text-white">
                          {tpl.label}{' '}
                          <span style={{ color: tpl.previewAccent }}>POP</span>
                        </p>
                        <p className="truncate text-[9px] text-gray-400">
                          {tpl.id}
                        </p>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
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

      {selectedDbScene && (
        <VisualComposerModal
          project={project}
          scene={selectedDbScene}
          isOpen={visualStudioOpen}
          onClose={() => setVisualStudioOpen(false)}
        />
      )}
    </div>
  );
}
