import {
  CAMERA_MOTIONS,
  CAPTION_POSITIONS,
  CAPTION_TEMPLATE_IDS,
  CLIP_TRANSITIONS,
  CUTOUT_POSITIONS,
  CameraMotion,
  CaptionPosition,
  CaptionTemplateId,
  ClipKeyframe,
  ClipTransition,
  CutoutPosition,
  ForegroundCutoutConfig,
  LAYOUT_MODES,
  LayoutMode,
  ProjectDTO,
  SOCIAL_NEWS_VARIANTS,
  SceneDTO,
  SocialNewsVariant,
  WIDGET_POSITIONS,
  WidgetPosition,
} from '@studio/shared-types';
import { CAPTION_TEMPLATES } from '@studio/video-engine/browser';
import {
  Check,
  Columns2,
  Diamond,
  Layers,
  Lock,
  Mic,
  Plus,
  RefreshCw,
  Rows2,
  Sparkles,
  Square,
  Trash2,
  Unlock,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/store';
import {
  useRegenerateSceneAudioMutation,
  useRegenerateSceneVisualMutation,
  useUpdateSceneMutation,
} from '@/features/scenes/scenesApi';
import { useGetIngredientsQuery } from '@/features/vault/vaultApi';
import { VisualComposerModal } from './VisualComposerModal';
import {
  removeWidgetClip,
  setCaptionTemplate,
  setClipKeyframes,
  setSelectedKeyframeOffset,
  setSelectedWidgetId,
  toggleClipLock,
  updateAudioClip,
  updateCaptionStyle,
  updateVisualClip,
  updateWidgetClip,
} from './timelineSlice';

interface ClipInspectorProps {
  project: ProjectDTO;
  scenes: SceneDTO[];
}

const HIGHLIGHT_SWATCHES = [
  { label: 'Gold', hex: '#FACC15' },
  { label: 'Emerald', hex: '#22C55E' },
  { label: 'White', hex: '#FFFFFF' },
  { label: 'Coral', hex: '#EF4444' },
];

const LAYOUT_OPTIONS: Array<{
  mode: LayoutMode;
  label: string;
  icon: typeof Square;
}> = [
  { mode: 'full', label: 'Full', icon: Square },
  { mode: 'split_vertical', label: 'Top/Bottom', icon: Rows2 },
  { mode: 'split_horizontal', label: 'Left/Right', icon: Columns2 },
];

export function ClipInspector({ project, scenes }: ClipInspectorProps) {
  const dispatch = useAppDispatch();
  const present = useAppSelector((state) => state.timeline.present);
  const currentFrame = useAppSelector((state) => state.timeline.currentFrame);
  const selectedClipId = useAppSelector((state) => state.timeline.selectedClipId);
  const selectedWidgetId = useAppSelector((state) => state.timeline.selectedWidgetId);
  const selectedKeyframeOffset = useAppSelector(
    (state) => state.timeline.selectedKeyframeOffset,
  );

  const { data: ingredients = [] } = useGetIngredientsQuery();
  const [captionScope, setCaptionScope] = useState<'global' | 'scene'>('global');
  const [visualStudioOpen, setVisualStudioOpen] = useState(false);

  const [updateScene, { isLoading: isSavingScene }] = useUpdateSceneMutation();
  const [regenerateVisual, { isLoading: isRegeneratingVisual }] =
    useRegenerateSceneVisualMutation();
  const [regenerateAudio, { isLoading: isRegeneratingAudio }] =
    useRegenerateSceneAudioMutation();

  const selectedWidget = (present?.widgetTrack ?? []).find(
    (w) => w.id === selectedWidgetId,
  );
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

  const availableSecondaryAssets = useMemo(() => {
    const items: Array<{ label: string; url: string }> = [];
    const seen = new Set<string>();
    for (const s of scenes) {
      if (s.mediaUrl && !seen.has(s.mediaUrl)) {
        seen.add(s.mediaUrl);
        items.push({ label: `Scene ${s.orderIndex + 1}`, url: s.mediaUrl });
      }
      for (const t of s.takes ?? []) {
        if (t.url && !seen.has(t.url)) {
          seen.add(t.url);
          items.push({ label: `S${s.orderIndex + 1} Take`, url: t.url });
        }
      }
    }
    return items;
  }, [scenes]);

  if (!present) return null;

  const fps = present.fps || 30;

  // ── 1. Selected Motion-Graphics Widget Inspector ─────────────────────────────
  if (selectedWidget) {
    const widgetDurationSec = Number(
      (selectedWidget.durationInFrames / fps).toFixed(1),
    );
    const widgetStartSec = Number((selectedWidget.startFrame / fps).toFixed(1));

    return (
      <div className="flex-1 space-y-4 overflow-y-auto p-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="rounded-full bg-[#0D1710] px-3 py-1 text-[11px] font-semibold text-[#22C55E]">
              {selectedWidget.type.replace(/_/g, ' ')}
            </span>
            <span className="rounded-full bg-[#DCEADF] px-2.5 py-0.5 text-[11px] font-semibold text-[#15803D]">
              @{widgetStartSec}s · {widgetDurationSec}s
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                dispatch(
                  toggleClipLock({ track: 'widgets', id: selectedWidget.id }),
                )
              }
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-semibold transition ${
                selectedWidget.isLocked
                  ? 'border-[#22C55E] bg-[#0D1710] text-[#22C55E]'
                  : 'border-[#E6EBE8] bg-[#F5F7F6] text-[#6B7280] hover:text-[#111827]'
              }`}
            >
              {selectedWidget.isLocked ? (
                <Lock className="h-3 w-3" />
              ) : (
                <Unlock className="h-3 w-3" />
              )}
              {selectedWidget.isLocked ? 'Locked' : 'Unlocked'}
            </button>

            <button
              type="button"
              onClick={() => dispatch(setSelectedWidgetId(null))}
              className="rounded-full border border-[#E6EBE8] bg-[#F5F7F6] px-2.5 py-1 text-[10px] font-semibold text-[#6B7280] hover:text-[#111827]"
            >
              Back to Clip
            </button>
          </div>
        </div>

        {/* Position & Timing */}
        <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] p-3">
          <div>
            <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
              Safe-Zone Position
            </label>
            <select
              value={selectedWidget.position}
              onChange={(e) =>
                dispatch(
                  updateWidgetClip({
                    id: selectedWidget.id,
                    position: e.target.value as WidgetPosition,
                  }),
                )
              }
              className="w-full rounded-xl border border-[#E6EBE8] bg-white px-2.5 py-1.5 text-xs text-[#111827] focus:border-[#22C55E] focus:outline-none"
            >
              {WIDGET_POSITIONS.map((pos) => (
                <option key={pos} value={pos}>
                  {pos}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
              <span>Duration</span>
              <span className="font-mono text-[#111827]">{widgetDurationSec}s</span>
            </div>
            <input
              type="range"
              min={1}
              max={12}
              step={0.5}
              value={widgetDurationSec}
              onChange={(e) =>
                dispatch(
                  updateWidgetClip({
                    id: selectedWidget.id,
                    durationInFrames: Math.round(Number(e.target.value) * fps),
                  }),
                )
              }
              className="mt-1.5 w-full accent-[#22C55E]"
            />
          </div>
        </div>

        {/* Widget-Type Specific Live Editors */}
        {selectedWidget.type === 'ANIMATED_COUNTER' && (
          <div className="space-y-3 rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] p-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[10px] font-semibold text-[#6B7280]">
                  Start Value
                </label>
                <input
                  type="number"
                  value={selectedWidget.props.startValue}
                  onChange={(e) =>
                    dispatch(
                      updateWidgetClip({
                        id: selectedWidget.id,
                        props: { startValue: Number(e.target.value) || 0 },
                      }),
                    )
                  }
                  className="w-full rounded-xl border border-[#E6EBE8] bg-white px-2.5 py-1.5 text-xs text-[#111827]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-semibold text-[#6B7280]">
                  End Value
                </label>
                <input
                  type="number"
                  value={selectedWidget.props.endValue}
                  onChange={(e) =>
                    dispatch(
                      updateWidgetClip({
                        id: selectedWidget.id,
                        props: { endValue: Number(e.target.value) || 0 },
                      }),
                    )
                  }
                  className="w-full rounded-xl border border-[#E6EBE8] bg-white px-2.5 py-1.5 text-xs text-[#111827]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-semibold text-[#6B7280]">
                  Prefix
                </label>
                <input
                  type="text"
                  value={selectedWidget.props.prefix ?? ''}
                  onChange={(e) =>
                    dispatch(
                      updateWidgetClip({
                        id: selectedWidget.id,
                        props: { prefix: e.target.value },
                      }),
                    )
                  }
                  placeholder="₹ or $"
                  className="w-full rounded-xl border border-[#E6EBE8] bg-white px-2.5 py-1.5 text-xs text-[#111827]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-semibold text-[#6B7280]">
                  Suffix
                </label>
                <input
                  type="text"
                  value={selectedWidget.props.suffix ?? ''}
                  onChange={(e) =>
                    dispatch(
                      updateWidgetClip({
                        id: selectedWidget.id,
                        props: { suffix: e.target.value },
                      }),
                    )
                  }
                  placeholder="Cr, %, M+"
                  className="w-full rounded-xl border border-[#E6EBE8] bg-white px-2.5 py-1.5 text-xs text-[#111827]"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[10px] font-semibold text-[#6B7280]">
                Label
              </label>
              <input
                type="text"
                value={selectedWidget.props.label}
                onChange={(e) =>
                  dispatch(
                    updateWidgetClip({
                      id: selectedWidget.id,
                      props: { label: e.target.value },
                    }),
                  )
                }
                className="w-full rounded-xl border border-[#E6EBE8] bg-white px-2.5 py-1.5 text-xs text-[#111827]"
              />
            </div>

            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-[#6B7280]">Accent Color</span>
              <div className="flex items-center gap-1.5">
                {HIGHLIGHT_SWATCHES.map((sw) => (
                  <button
                    key={sw.hex}
                    type="button"
                    onClick={() =>
                      dispatch(
                        updateWidgetClip({
                          id: selectedWidget.id,
                          props: { accentColor: sw.hex },
                        }),
                      )
                    }
                    className={`h-5 w-5 rounded-full border ${
                      selectedWidget.props.accentColor.toUpperCase() === sw.hex
                        ? 'border-[#111827] ring-2 ring-[#22C55E]'
                        : 'border-gray-300'
                    }`}
                    style={{ backgroundColor: sw.hex }}
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        {selectedWidget.type === 'NEWSPAPER_HIGHLIGHT' && (
          <div className="space-y-3 rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] p-3">
            <div>
              <label className="mb-1 block text-[10px] font-semibold text-[#6B7280]">
                Newspaper Headline
              </label>
              <textarea
                rows={2}
                value={selectedWidget.props.headline}
                onChange={(e) =>
                  dispatch(
                    updateWidgetClip({
                      id: selectedWidget.id,
                      props: { headline: e.target.value },
                    }),
                  )
                }
                className="w-full rounded-xl border border-[#E6EBE8] bg-white px-2.5 py-1.5 text-xs text-[#111827]"
              />
            </div>

            <div>
              <label className="mb-1 block text-[10px] font-semibold text-[#6B7280]">
                Highlighted Phrase (Animated Marker)
              </label>
              <input
                type="text"
                value={selectedWidget.props.highlightedPhrase}
                onChange={(e) =>
                  dispatch(
                    updateWidgetClip({
                      id: selectedWidget.id,
                      props: { highlightedPhrase: e.target.value },
                    }),
                  )
                }
                className="w-full rounded-xl border border-[#E6EBE8] bg-white px-2.5 py-1.5 text-xs text-[#111827]"
              />
            </div>

            <div>
              <label className="mb-1 block text-[10px] font-semibold text-[#6B7280]">
                Source Masthead
              </label>
              <input
                type="text"
                value={selectedWidget.props.sourceName ?? ''}
                onChange={(e) =>
                  dispatch(
                    updateWidgetClip({
                      id: selectedWidget.id,
                      props: { sourceName: e.target.value },
                    }),
                  )
                }
                className="w-full rounded-xl border border-[#E6EBE8] bg-white px-2.5 py-1.5 text-xs text-[#111827]"
              />
            </div>

            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-[#6B7280]">Marker Color</span>
              <div className="flex items-center gap-1.5">
                {HIGHLIGHT_SWATCHES.map((sw) => (
                  <button
                    key={sw.hex}
                    type="button"
                    onClick={() =>
                      dispatch(
                        updateWidgetClip({
                          id: selectedWidget.id,
                          props: { highlightColor: sw.hex },
                        }),
                      )
                    }
                    className={`h-5 w-5 rounded-full border ${
                      selectedWidget.props.highlightColor.toUpperCase() === sw.hex
                        ? 'border-[#111827] ring-2 ring-[#22C55E]'
                        : 'border-gray-300'
                    }`}
                    style={{ backgroundColor: sw.hex }}
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        {selectedWidget.type === 'SOCIAL_NEWS_POPUP' && (
          <div className="space-y-3 rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] p-3">
            <div>
              <label className="mb-1 block text-[10px] font-semibold text-[#6B7280]">
                Card Variant
              </label>
              <select
                value={selectedWidget.props.variant}
                onChange={(e) =>
                  dispatch(
                    updateWidgetClip({
                      id: selectedWidget.id,
                      props: { variant: e.target.value as SocialNewsVariant },
                    }),
                  )
                }
                className="w-full rounded-xl border border-[#E6EBE8] bg-white px-2.5 py-1.5 text-xs text-[#111827]"
              >
                {SOCIAL_NEWS_VARIANTS.map((v) => (
                  <option key={v} value={v}>
                    {v.replace('_', ' ')}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[10px] font-semibold text-[#6B7280]">
                  Title / Author
                </label>
                <input
                  type="text"
                  value={selectedWidget.props.title}
                  onChange={(e) =>
                    dispatch(
                      updateWidgetClip({
                        id: selectedWidget.id,
                        props: { title: e.target.value },
                      }),
                    )
                  }
                  className="w-full rounded-xl border border-[#E6EBE8] bg-white px-2.5 py-1.5 text-xs text-[#111827]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-semibold text-[#6B7280]">
                  Handle (optional)
                </label>
                <input
                  type="text"
                  value={selectedWidget.props.handle ?? ''}
                  onChange={(e) =>
                    dispatch(
                      updateWidgetClip({
                        id: selectedWidget.id,
                        props: { handle: e.target.value },
                      }),
                    )
                  }
                  className="w-full rounded-xl border border-[#E6EBE8] bg-white px-2.5 py-1.5 text-xs text-[#111827]"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[10px] font-semibold text-[#6B7280]">
                Body Text
              </label>
              <textarea
                rows={2}
                value={selectedWidget.props.body}
                onChange={(e) =>
                  dispatch(
                    updateWidgetClip({
                      id: selectedWidget.id,
                      props: { body: e.target.value },
                    }),
                  )
                }
                className="w-full rounded-xl border border-[#E6EBE8] bg-white px-2.5 py-1.5 text-xs text-[#111827]"
              />
            </div>

            <div className="flex items-center justify-between">
              <label className="inline-flex items-center gap-2 text-[11px] font-medium text-[#111827]">
                <input
                  type="checkbox"
                  checked={selectedWidget.props.triggerPopSfx !== false}
                  onChange={(e) =>
                    dispatch(
                      updateWidgetClip({
                        id: selectedWidget.id,
                        props: { triggerPopSfx: e.target.checked },
                      }),
                    )
                  }
                  className="accent-[#22C55E]"
                />
                Play pop SFX on slide-in
              </label>

              <div className="flex items-center gap-1.5">
                {HIGHLIGHT_SWATCHES.map((sw) => (
                  <button
                    key={sw.hex}
                    type="button"
                    onClick={() =>
                      dispatch(
                        updateWidgetClip({
                          id: selectedWidget.id,
                          props: { accentColor: sw.hex },
                        }),
                      )
                    }
                    className={`h-5 w-5 rounded-full border ${
                      selectedWidget.props.accentColor.toUpperCase() === sw.hex
                        ? 'border-[#111827] ring-2 ring-[#22C55E]'
                        : 'border-gray-300'
                    }`}
                    style={{ backgroundColor: sw.hex }}
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={() => dispatch(removeWidgetClip(selectedWidget.id))}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#EF4444]/30 bg-red-50 px-3.5 py-1.5 text-[11px] font-semibold text-[#EF4444] hover:bg-red-100"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Remove Widget
          </button>
        </div>
      </div>
    );
  }

  // ── 2. Selected Visual Clip Inspector ─────────────────────────────────────────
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

  const currentLayoutMode: LayoutMode = selectedVisual?.layoutMode ?? 'full';
  const currentSplitLabels: [string, string] = selectedVisual?.splitLabels ?? [
    'Before',
    'After',
  ];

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
    <>
      <div className="flex-1 space-y-4 overflow-y-auto p-4 text-xs">
        {!selectedVisual ? (
          <p className="py-6 text-center text-[#6B7280]">
            Click any scene clip or widget on the timeline below to inspect and edit it.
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

            {/* Split-Screen Comparison Layout Mode */}
            <div className="space-y-2.5 rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] p-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
                  Layout Mode
                </span>
                <span className="font-mono text-[10px] font-semibold text-[#15803D]">
                  {LAYOUT_MODES.includes(currentLayoutMode) ? currentLayoutMode : 'full'}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {LAYOUT_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = currentLayoutMode === opt.mode;
                  return (
                    <button
                      key={opt.mode}
                      type="button"
                      onClick={() =>
                        dispatch(
                          updateVisualClip({
                            sceneId: selectedVisual.sceneId,
                            layoutMode: opt.mode,
                            ...(opt.mode !== 'full' && !selectedVisual.splitLabels
                              ? { splitLabels: ['Before', 'After'] }
                              : {}),
                          }),
                        )
                      }
                      className={`inline-flex items-center justify-center gap-1 rounded-xl border px-2 py-1.5 text-[11px] font-semibold transition ${
                        active
                          ? 'border-[#22C55E] bg-[#0C140F] text-[#22C55E]'
                          : 'border-[#E6EBE8] bg-white text-[#6B7280] hover:text-[#111827]'
                      }`}
                    >
                      <Icon className="h-3 w-3" />
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              {currentLayoutMode !== 'full' && (
                <div className="space-y-2.5 border-t border-[#E6EBE8] pt-2.5">
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="text-[10px] font-semibold text-[#6B7280]">
                        Secondary Comparison Media
                      </label>
                      {selectedVisual.secondaryMediaUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            dispatch(
                              updateVisualClip({
                                sceneId: selectedVisual.sceneId,
                                secondaryMediaUrl: null,
                              }),
                            )
                          }
                          className="text-[10px] font-semibold text-[#EF4444] hover:underline"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      value={selectedVisual.secondaryMediaUrl ?? ''}
                      onChange={(e) =>
                        dispatch(
                          updateVisualClip({
                            sceneId: selectedVisual.sceneId,
                            secondaryMediaUrl: e.target.value || null,
                          }),
                        )
                      }
                      placeholder="Paste image/MP4 URL or pick below..."
                      className="w-full rounded-xl border border-[#E6EBE8] bg-white px-2.5 py-1.5 text-xs text-[#111827] focus:border-[#22C55E] focus:outline-none"
                    />
                    {availableSecondaryAssets.length > 0 && (
                      <div className="mt-1.5 flex gap-1.5 overflow-x-auto pb-1">
                        {availableSecondaryAssets.slice(0, 8).map((asset) => {
                          const isPicked = selectedVisual.secondaryMediaUrl === asset.url;
                          return (
                            <button
                              key={asset.url}
                              type="button"
                              title={asset.label}
                              onClick={() =>
                                dispatch(
                                  updateVisualClip({
                                    sceneId: selectedVisual.sceneId,
                                    secondaryMediaUrl: asset.url,
                                  }),
                                )
                              }
                              className={`relative h-10 w-10 shrink-0 overflow-hidden rounded-lg border transition ${
                                isPicked
                                  ? 'border-[#22C55E] ring-2 ring-[#22C55E]'
                                  : 'border-[#E6EBE8] opacity-80 hover:opacity-100'
                              }`}
                            >
                              <img
                                src={asset.url}
                                alt={asset.label}
                                className="h-full w-full object-cover"
                              />
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <span className="text-[10px] font-semibold text-[#6B7280]">
                        Corner Labels
                      </span>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            dispatch(
                              updateVisualClip({
                                sceneId: selectedVisual.sceneId,
                                splitLabels: ['Before', 'After'],
                              }),
                            )
                          }
                          className="rounded-full bg-[#DCEADF] px-2 py-0.5 text-[9px] font-semibold text-[#15803D]"
                        >
                          Before / After
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            dispatch(
                              updateVisualClip({
                                sceneId: selectedVisual.sceneId,
                                splitLabels: ['Myth', 'Fact'],
                              }),
                            )
                          }
                          className="rounded-full bg-[#DCEADF] px-2 py-0.5 text-[9px] font-semibold text-[#15803D]"
                        >
                          Myth / Fact
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={currentSplitLabels[0]}
                        onChange={(e) =>
                          dispatch(
                            updateVisualClip({
                              sceneId: selectedVisual.sceneId,
                              splitLabels: [e.target.value, currentSplitLabels[1]],
                            }),
                          )
                        }
                        placeholder="Top / Left"
                        className="rounded-xl border border-[#E6EBE8] bg-white px-2.5 py-1.5 text-xs text-[#111827]"
                      />
                      <input
                        type="text"
                        value={currentSplitLabels[1]}
                        onChange={(e) =>
                          dispatch(
                            updateVisualClip({
                              sceneId: selectedVisual.sceneId,
                              splitLabels: [currentSplitLabels[0], e.target.value],
                            }),
                          )
                        }
                        placeholder="Bottom / Right"
                        className="rounded-xl border border-[#E6EBE8] bg-white px-2.5 py-1.5 text-xs text-[#111827]"
                      />
                    </div>
                  </div>
                </div>
              )}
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
                      {t.replace('_', ' ')}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* 2.5D Parallax Foreground Cutout */}
            <div className="space-y-2.5 rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] p-3">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#111827]">
                  <Layers className="h-3 w-3 text-[#22C55E]" />
                  2.5D Floating Cutout
                </span>
                {selectedVisual.foregroundCutout && (
                  <button
                    type="button"
                    onClick={() =>
                      dispatch(
                        updateVisualClip({
                          sceneId: selectedVisual.sceneId,
                          foregroundCutout: null,
                        }),
                      )
                    }
                    className="text-[10px] font-semibold text-[#EF4444] hover:underline"
                  >
                    Remove
                  </button>
                )}
              </div>

              <input
                type="text"
                value={selectedVisual.foregroundCutout?.imageUrl ?? ''}
                onChange={(e) => {
                  const url = e.target.value.trim();
                  if (!url) {
                    dispatch(
                      updateVisualClip({
                        sceneId: selectedVisual.sceneId,
                        foregroundCutout: null,
                      }),
                    );
                    return;
                  }
                  const cur: ForegroundCutoutConfig = selectedVisual.foregroundCutout ?? {
                    imageUrl: url,
                    depthSpeed: 1.45,
                    position: 'center',
                    scale: 0.85,
                  };
                  dispatch(
                    updateVisualClip({
                      sceneId: selectedVisual.sceneId,
                      foregroundCutout: { ...cur, imageUrl: url },
                    }),
                  );
                }}
                placeholder="PNG URL (/storage/assets/graphics/... or Ingredient)"
                className="w-full rounded-xl border border-[#E6EBE8] bg-white px-2.5 py-1.5 text-xs text-[#111827] focus:border-[#22C55E] focus:outline-none"
              />

              {ingredients.length > 0 && (
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {ingredients.slice(0, 8).map((ing) => {
                    const picked =
                      selectedVisual.foregroundCutout?.imageUrl === ing.imageUrl;
                    return (
                      <button
                        key={ing.id}
                        type="button"
                        title={`Attach ${ing.name}`}
                        onClick={() =>
                          dispatch(
                            updateVisualClip({
                              sceneId: selectedVisual.sceneId,
                              foregroundCutout: {
                                imageUrl: ing.imageUrl,
                                depthSpeed:
                                  selectedVisual.foregroundCutout?.depthSpeed ?? 1.45,
                                position:
                                  selectedVisual.foregroundCutout?.position ?? 'center',
                                scale: selectedVisual.foregroundCutout?.scale ?? 0.85,
                              },
                            }),
                          )
                        }
                        className={`relative h-9 w-9 shrink-0 overflow-hidden rounded-lg border transition ${
                          picked
                            ? 'border-[#22C55E] ring-2 ring-[#22C55E]'
                            : 'border-[#E6EBE8] opacity-80 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={ing.imageUrl}
                          alt={ing.name}
                          className="h-full w-full object-cover"
                        />
                      </button>
                    );
                  })}
                </div>
              )}

              {selectedVisual.foregroundCutout && (
                <div className="grid grid-cols-2 gap-2 border-t border-[#E6EBE8] pt-2">
                  <div>
                    <div className="flex justify-between text-[10px] text-[#6B7280]">
                      <span>Depth Speed</span>
                      <span className="font-mono font-semibold text-[#111827]">
                        {selectedVisual.foregroundCutout.depthSpeed.toFixed(2)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1.2}
                      max={1.8}
                      step={0.05}
                      value={selectedVisual.foregroundCutout.depthSpeed}
                      onChange={(e) =>
                        dispatch(
                          updateVisualClip({
                            sceneId: selectedVisual.sceneId,
                            foregroundCutout: {
                              ...selectedVisual.foregroundCutout!,
                              depthSpeed: Number(e.target.value),
                            },
                          }),
                        )
                      }
                      className="w-full accent-[#22C55E]"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[10px] text-[#6B7280]">
                      <span>Scale</span>
                      <span className="font-mono font-semibold text-[#111827]">
                        {selectedVisual.foregroundCutout.scale.toFixed(2)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.4}
                      max={1.6}
                      step={0.05}
                      value={selectedVisual.foregroundCutout.scale}
                      onChange={(e) =>
                        dispatch(
                          updateVisualClip({
                            sceneId: selectedVisual.sceneId,
                            foregroundCutout: {
                              ...selectedVisual.foregroundCutout!,
                              scale: Number(e.target.value),
                            },
                          }),
                        )
                      }
                      className="w-full accent-[#22C55E]"
                    />
                  </div>

                  <div className="col-span-2">
                    <label className="mb-1 block text-[10px] text-[#6B7280]">
                      Cutout Position
                    </label>
                    <select
                      value={selectedVisual.foregroundCutout.position}
                      onChange={(e) =>
                        dispatch(
                          updateVisualClip({
                            sceneId: selectedVisual.sceneId,
                            foregroundCutout: {
                              ...selectedVisual.foregroundCutout!,
                              position: e.target.value as CutoutPosition,
                            },
                          }),
                        )
                      }
                      className="w-full rounded-xl border border-[#E6EBE8] bg-white px-2.5 py-1.5 text-xs text-[#111827]"
                    >
                      {CUTOUT_POSITIONS.map((pos) => (
                        <option key={pos} value={pos}>
                          {pos}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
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
                      const active = activeKeyframe?.frameOffset === kf.frameOffset;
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
                              : 'border border-[#E6EBE8] bg-white text-[#111827]'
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
                        captionScope === 'scene' ? selectedVisual.sceneId : undefined,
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
                      <p className="truncate text-[9px] text-gray-400">{tpl.id}</p>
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

      {selectedDbScene && (
        <VisualComposerModal
          project={project}
          scene={selectedDbScene}
          isOpen={visualStudioOpen}
          onClose={() => setVisualStudioOpen(false)}
        />
      )}
    </>
  );
}
