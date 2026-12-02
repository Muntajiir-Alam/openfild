import {
  ASPECT_RATIOS,
  AUTO_PILOT_MACRO_IDS,
  AspectRatio,
  AutoPilotMacroId,
  OPUSCAR_STYLES,
  PUBLISH_PLATFORMS,
  PublishPlatform,
  VideoTemplate,
} from '@studio/shared-types';
import {
  BookmarkPlus,
  Clapperboard,
  LayoutTemplate,
  Palette,
  Rocket,
  Sparkles,
  Trash2,
  Users,
  Zap,
} from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/store';
import { VoiceSelector } from '@/features/audio/components/VoiceSelector';
import { useGetSocialAccountsQuery } from '@/features/publish/publishApi';
import {
  useGetBrandKitsQuery,
  useGetCharactersQuery,
} from '@/features/vault/vaultApi';
import { ConfirmModal } from '@/shared/ui/ConfirmModal';
import { pushToast } from '@/shared/ui/toastSlice';
import {
  useAnalyzeProjectMutation,
  useCreateProjectMutation,
  useDeleteProjectMutation,
  useGetProjectsQuery,
  useStartAutoPilotMutation,
} from '../projectsApi';
import { setActiveProjectId, setScriptDraftPreset } from '../projectsSlice';
import { useCreateTemplateMutation } from '../templatesApi';
import { TemplateGallery } from './TemplateGallery';

const SAMPLE_SCRIPT = `In the neon-soaked alleys of Neo-Tokyo, autonomous couriers race against midnight curfews.
Every package carries encrypted memories that nobody is allowed to read.
When unit 7 intercepts a corrupted drive, the city's entire power grid flickers to life.
By dawn, only one question remains: who wrote the memory?`;

const STYLE_PRESETS = OPUSCAR_STYLES.map((s) => ({
  value: s.id,
  label: `${s.label} — ${s.category}`,
}));

const VOICE_SPEED_OPTIONS = [
  { value: '-15%', label: 'Slow (-15%)' },
  { value: '-5%', label: 'Relaxed (-5%)' },
  { value: '+0%', label: 'Normal (0%)' },
  { value: '+5%', label: 'Crisp (+5%)' },
  { value: '+12%', label: 'Fast (+12%)' },
  { value: '+20%', label: 'Viral Rapid (+20%)' },
];

const MACRO_LABELS: Record<AutoPilotMacroId, string> = {
  VIRAL_SHORTS: '⚡ Viral Fast-Paced Shorts',
  CINEMATIC: '🎬 Cinematic Polish',
  AUTO_SFX: '🔊 Auto-Add Transition SFX',
  HOOK_BOOSTER: '🎯 Hook Booster (First 3s)',
};

export function ScriptEditor() {
  const dispatch = useAppDispatch();
  const scriptDraftPreset = useAppSelector((state) => state.projects.scriptDraftPreset);
  const { data: projects = [] } = useGetProjectsQuery();
  const { data: socialAccounts = [] } = useGetSocialAccountsQuery();
  const { data: brandKits = [] } = useGetBrandKitsQuery();
  const { data: vaultCharacters = [] } = useGetCharactersQuery();

  const [createProject, { isLoading: isCreating, error: createError }] =
    useCreateProjectMutation();
  const [analyzeProject, { isLoading: isAnalyzing, error: analyzeError }] =
    useAnalyzeProjectMutation();
  const [startAutoPilot, { isLoading: isStartingAutoPilot, error: autoPilotError }] =
    useStartAutoPilotMutation();
  const [deleteProject] = useDeleteProjectMutation();
  const [createTemplate, { isLoading: isSavingTemplate }] =
    useCreateTemplateMutation();

  const [showTemplates, setShowTemplates] = useState(false);
  const [pendingDeleteProject, setPendingDeleteProject] = useState<{
    id: string;
    title: string;
  } | null>(null);

  const [title, setTitle] = useState(scriptDraftPreset?.title ?? '');
  const [rawScript, setRawScript] = useState(scriptDraftPreset?.rawScript ?? '');
  const [stylePreset, setStylePreset] = useState(
    scriptDraftPreset?.stylePreset ?? STYLE_PRESETS[0]?.value ?? 'dark_documentary',
  );
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>(
    scriptDraftPreset?.aspectRatio ?? '9:16',
  );
  const [voiceId, setVoiceId] = useState(
    scriptDraftPreset?.voiceId ?? 'hi-IN-MadhurNeural',
  );
  const [voiceSpeed, setVoiceSpeed] = useState('+5%');
  const [bgmVolume, setBgmVolume] = useState(0.2);

  // Phase 7: Full Auto-Pilot state
  const [autoPilotEnabled, setAutoPilotEnabled] = useState(false);
  const [autoPilotMacro, setAutoPilotMacro] =
    useState<AutoPilotMacroId>('VIRAL_SHORTS');
  const [stopBeforePublish, setStopBeforePublish] = useState(true);
  const [targetPlatforms, setTargetPlatforms] = useState<PublishPlatform[]>([]);

  // Phase 8: Brand Kit & Locked Characters Vault selection
  const [selectedBrandKitId, setSelectedBrandKitId] = useState<string>('');
  const [selectedCharacterIds, setSelectedCharacterIds] = useState<string[]>([]);

  useEffect(() => {
    if (!scriptDraftPreset) return;
    setTitle(scriptDraftPreset.title);
    setRawScript(scriptDraftPreset.rawScript);
    setStylePreset(scriptDraftPreset.stylePreset);
    setAspectRatio(scriptDraftPreset.aspectRatio);
    setVoiceId(scriptDraftPreset.voiceId);
  }, [scriptDraftPreset]);

  const isSubmitting = isCreating || isAnalyzing || isStartingAutoPilot;
  const error = createError ?? analyzeError ?? autoPilotError;
  const connectedPlatforms = new Set(
    socialAccounts.filter((a) => a.isConnected).map((a) => a.platform),
  );

  const handleLoadSample = () => {
    setTitle('Midnight Courier of Neo-Tokyo');
    setRawScript(SAMPLE_SCRIPT);
  };

  const togglePlatform = (platform: PublishPlatform) => {
    setTargetPlatforms((prev) =>
      prev.includes(platform)
        ? prev.filter((p) => p !== platform)
        : [...prev, platform],
    );
  };

  const toggleCharacter = (id: string) => {
    setSelectedCharacterIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleSelectBrandKit = (kitId: string) => {
    setSelectedBrandKitId(kitId);
    const kit = brandKits.find((k) => k.id === kitId);
    if (kit) {
      setStylePreset(kit.defaultStylePreset);
      setVoiceId(kit.defaultVoiceId);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !rawScript.trim()) return;

    try {
      const created = await createProject({
        title: title.trim(),
        rawScript: rawScript.trim(),
        stylePreset,
        aspectRatio,
        voiceId,
        voiceSpeed,
        bgmVolume,
        brandKitId: selectedBrandKitId || null,
        characterIds: selectedCharacterIds,
      }).unwrap();

      dispatch(setScriptDraftPreset(null));
      dispatch(setActiveProjectId(created.project.id));

      if (autoPilotEnabled) {
        await startAutoPilot({
          id: created.project.id,
          body: {
            macroId: autoPilotMacro,
            stopBeforePublish,
            targetPlatforms: stopBeforePublish ? [] : targetPlatforms,
          },
        }).unwrap();
      } else {
        await analyzeProject(created.project.id).unwrap();
      }
    } catch {
      // Error surfaced via RTK Query state
    }
  };

  const handleApplyTemplate = (tpl: VideoTemplate) => {
    setTitle(tpl.title.replace(/^[^\p{L}\p{N}]+/u, '').trim() || tpl.title);
    setRawScript(tpl.rawScript);
    setStylePreset(tpl.stylePreset);
    setAspectRatio(tpl.aspectRatio);
    setVoiceId(tpl.voiceId);
    setShowTemplates(false);
    dispatch(
      pushToast({
        title: 'Template loaded into Script Studio',
        message: 'Edit anything or click Analyze Script / Generate Full Video.',
        variant: 'success',
      }),
    );
  };

  const handleSaveAsTemplate = async () => {
    if (title.trim().length < 2 || rawScript.trim().length < 10) {
      dispatch(
        pushToast({
          title: 'Enter a title & script first to save as template',
          variant: 'info',
        }),
      );
      return;
    }
    try {
      await createTemplate({
        title: title.trim(),
        description: `Custom ${aspectRatio} template using ${stylePreset}`,
        rawScript: rawScript.trim(),
        stylePreset,
        voiceId,
        aspectRatio,
      }).unwrap();
      dispatch(
        pushToast({
          title: 'Saved to My Templates',
          variant: 'success',
        }),
      );
    } catch {
      dispatch(
        pushToast({
          title: 'Failed to save template',
          variant: 'error',
        }),
      );
    }
  };

  return (
    <div className="space-y-5">
      {/* Collapsible Ready-Made Template Gallery */}
      {showTemplates && (
        <div className="rounded-2xl border border-[#C8DEC9] bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-[#111827]">
                Ready-Made Video Templates
              </h3>
              <p className="text-xs text-[#6B7280]">
                Pick any Hindi or English template — script, Opuscar style &amp; voice auto-load in 1 click.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowTemplates(false)}
              className="rounded-full border border-[#E6EBE8] bg-[#F5F7F6] px-3 py-1 text-xs font-semibold text-[#111827] hover:bg-gray-200"
            >
              Close Templates
            </button>
          </div>
          <TemplateGallery onSelectTemplate={handleApplyTemplate} />
        </div>
      )}

      <div className="grid grid-cols-12 gap-5">
      <div className="col-span-12 rounded-2xl border border-[#E6EBE8] bg-white p-6 shadow-sm lg:col-span-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0D1710] text-[#22C55E]">
              <Clapperboard className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-[#111827]">
                New Video Automation Project
              </h2>
              <p className="text-xs text-[#6B7280]">
                Start from scratch, use a ready-made template, or unleash Full Auto-Pilot.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowTemplates((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#C8DEC9] bg-[#DCEADF] px-4 py-1.5 text-xs font-semibold text-[#15803D] transition hover:bg-[#cde0d1]"
            >
              <LayoutTemplate className="h-3.5 w-3.5" />
              {showTemplates ? 'Hide Templates' : 'Browse Templates'}
            </button>
            <button
              type="button"
              onClick={handleLoadSample}
              className="rounded-full border border-[#E6EBE8] bg-[#F5F7F6] px-4 py-1.5 text-xs font-semibold text-[#111827] transition hover:bg-[#DCEADF] hover:text-[#15803D]"
            >
              Sample Script
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
              Project Title
            </label>
            <input
              type="text"
              required
              minLength={2}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., 60s Cyberpunk Short — Neo-Tokyo"
              className="w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-3.5 py-2.5 text-sm text-[#111827] placeholder-gray-400 focus:border-[#22C55E] focus:bg-white focus:outline-none"
            />
          </div>

          {/* Phase 8: Brand Kit & Locked Characters Picker */}
          {(brandKits.length > 0 || vaultCharacters.length > 0) && (
            <div className="grid grid-cols-1 gap-4 rounded-2xl border border-[#C8DEC9] bg-[#DCEADF]/45 p-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#15803D]">
                  <Palette className="h-3.5 w-3.5" />
                  Brand Kit (Watermark &amp; Defaults)
                </label>
                <select
                  value={selectedBrandKitId}
                  onChange={(e) => handleSelectBrandKit(e.target.value)}
                  className="w-full rounded-xl border border-[#C8DEC9] bg-white px-3 py-2 text-xs font-medium text-[#111827] focus:border-[#22C55E] focus:outline-none"
                >
                  <option value="">No Brand Kit (Custom Settings)</option>
                  {brandKits.map((kit) => (
                    <option key={kit.id} value={kit.id}>
                      {kit.name} ({kit.defaultStylePreset})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#15803D]">
                  <Users className="h-3.5 w-3.5" />
                  Select Characters ({selectedCharacterIds.length})
                </label>
                {vaultCharacters.length === 0 ? (
                  <p className="text-xs text-[#6B7280]">No characters in Vault yet.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {vaultCharacters.map((char) => {
                      const active = selectedCharacterIds.includes(char.id);
                      return (
                        <button
                          key={char.id}
                          type="button"
                          onClick={() => toggleCharacter(char.id)}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                            active
                              ? 'border-[#22C55E] bg-[#0F1712] text-white'
                              : 'border-[#C8DEC9] bg-white text-[#111827] hover:border-[#22C55E]'
                          }`}
                        >
                          {char.previewImageUrl && (
                            <img
                              src={char.previewImageUrl}
                              alt={char.name}
                              className="h-4 w-4 rounded-full object-cover"
                            />
                          )}
                          <span>{char.name}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                Style Preset
              </label>
              <select
                value={stylePreset}
                onChange={(e) => setStylePreset(e.target.value)}
                className="w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-3 py-2.5 text-sm text-[#111827] focus:border-[#22C55E] focus:bg-white focus:outline-none"
              >
                {STYLE_PRESETS.map((preset) => (
                  <option key={preset.value} value={preset.value}>
                    {preset.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                Aspect Ratio
              </label>
              <div className="grid grid-cols-2 gap-2">
                {ASPECT_RATIOS.map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => setAspectRatio(ratio)}
                    className={`rounded-xl border px-3 py-2 text-sm font-semibold transition ${
                      aspectRatio === ratio
                        ? 'border-[#22C55E] bg-[#DCEADF] text-[#15803D]'
                        : 'border-[#E6EBE8] bg-[#F5F7F6] text-[#6B7280] hover:text-[#111827]'
                    }`}
                  >
                    {ratio}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                Voice Preset
              </label>
              <VoiceSelector value={voiceId} onChange={setVoiceId} />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                Voice Speed
              </label>
              <select
                value={voiceSpeed}
                onChange={(e) => setVoiceSpeed(e.target.value)}
                className="w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-3 py-2 text-xs font-medium text-[#111827] focus:border-[#22C55E] focus:bg-white focus:outline-none"
              >
                {VOICE_SPEED_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                  BGM Volume ({Math.round(bgmVolume * 100)}%)
                </label>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={bgmVolume}
                onChange={(e) => setBgmVolume(Number(e.target.value))}
                className="mt-2 w-full accent-[#22C55E]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
              Raw Script
            </label>
            <textarea
              required
              minLength={10}
              rows={6}
              value={rawScript}
              onChange={(e) => setRawScript(e.target.value)}
              placeholder="Write or paste your narration script here (English, Hindi, Hinglish, etc.)..."
              className="w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-3.5 py-3 text-sm leading-relaxed text-[#111827] placeholder-gray-400 focus:border-[#22C55E] focus:bg-white focus:outline-none"
            />
          </div>

          {/* Phase 7: Full Auto-Pilot Toggle Card */}
          <div
            className={`rounded-2xl border p-4 transition ${
              autoPilotEnabled
                ? 'border-[#22C55E]/50 bg-[#0D1710] text-white'
                : 'border-[#E6EBE8] bg-[#F5F7F6] text-[#111827]'
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    autoPilotEnabled
                      ? 'bg-[#22C55E] text-[#0C140F]'
                      : 'bg-white text-[#15803D] border border-[#E6EBE8]'
                  }`}
                >
                  <Zap className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold">⚡ Full Auto-Pilot Mode</p>
                  <p
                    className={`text-xs ${
                      autoPilotEnabled ? 'text-gray-300' : 'text-[#6B7280]'
                    }`}
                  >
                    Script → Parallel Audio &amp; Visuals → Apply Macro → 1080p MP4 Render automatically.
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={autoPilotEnabled}
                aria-label="Toggle Full Auto-Pilot"
                onClick={() => setAutoPilotEnabled((prev) => !prev)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E] ${
                  autoPilotEnabled ? 'bg-[#22C55E]' : 'bg-gray-300'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                    autoPilotEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {autoPilotEnabled && (
              <div className="mt-4 space-y-3 border-t border-white/10 pt-4 text-xs">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                      Auto-Applied Style Macro
                    </label>
                    <select
                      value={autoPilotMacro}
                      onChange={(e) =>
                        setAutoPilotMacro(e.target.value as AutoPilotMacroId)
                      }
                      className="w-full rounded-xl border border-white/15 bg-[#152019] px-3 py-2 text-xs text-white focus:border-[#22C55E] focus:outline-none"
                    >
                      {AUTO_PILOT_MACRO_IDS.map((mId) => (
                        <option key={mId} value={mId}>
                          {MACRO_LABELS[mId]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-end pb-1.5">
                    <label className="flex cursor-pointer items-center gap-2 text-xs text-gray-200">
                      <input
                        type="checkbox"
                        checked={stopBeforePublish}
                        onChange={(e) => setStopBeforePublish(e.target.checked)}
                        className="h-4 w-4 rounded accent-[#22C55E]"
                      />
                      <span>Pause before publishing (Review MP4 first)</span>
                    </label>
                  </div>
                </div>

                {!stopBeforePublish && (
                  <div className="rounded-xl border border-white/10 bg-[#152019] p-3">
                    <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                      Auto-Publish Target Channels
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {PUBLISH_PLATFORMS.map((plat) => {
                        const isLinked = connectedPlatforms.has(plat);
                        const isChecked = targetPlatforms.includes(plat);
                        return (
                          <button
                            key={plat}
                            type="button"
                            disabled={!isLinked}
                            onClick={() => togglePlatform(plat)}
                            className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                              !isLinked
                                ? 'cursor-not-allowed border-white/5 text-gray-500'
                                : isChecked
                                  ? 'border-[#22C55E] bg-[#22C55E]/20 text-[#22C55E]'
                                  : 'border-white/15 text-gray-300 hover:border-white/40'
                            }`}
                          >
                            {plat} {isLinked ? '' : '(Not linked)'}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {error && (
            <div className="rounded-xl border border-[#EF4444]/40 bg-red-50 px-4 py-2.5 text-xs text-[#EF4444]">
              Failed to create or start project pipeline. Verify API connectivity and environment keys.
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              disabled={isSavingTemplate}
              onClick={() => void handleSaveAsTemplate()}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E6EBE8] bg-[#F5F7F6] px-4 py-2 text-xs font-semibold text-[#111827] transition hover:bg-[#DCEADF] hover:text-[#15803D] disabled:opacity-50"
            >
              <BookmarkPlus className="h-3.5 w-3.5 text-[#15803D]" />
              {isSavingTemplate ? 'Saving...' : 'Save as Template'}
            </button>

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-full bg-[#0F1712] px-6 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-[#1C2A21] disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E]"
            >
              {autoPilotEnabled ? (
                <>
                  <Rocket className="h-4 w-4 text-[#22C55E]" />
                  {isSubmitting ? 'Launching Auto-Pilot...' : '🚀 Generate Full Video'}
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 text-[#22C55E]" />
                  {isSubmitting ? 'Analyzing Script...' : 'Analyze Script'}
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Right Column: Existing Projects Quick Jump */}
      <div className="col-span-12 space-y-5 lg:col-span-4">
        <div className="rounded-2xl border border-[#C8DEC9] bg-[#DCEADF] p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#15803D]">
            Studio Tip
          </p>
          <p className="mt-2 text-sm font-semibold text-[#111827]">
            13 Opuscar Visual Styles + Templates
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[#15803D]/90">
            Click &quot;Browse Templates&quot; to start with ready-made viral formats, or enable Full Auto-Pilot for end-to-end 1080p MP4 production.
          </p>
        </div>

        <div className="rounded-2xl border border-[#E6EBE8] bg-white p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-[#111827]">
            All Projects ({projects.length})
          </h3>
          <p className="mt-0.5 text-xs text-[#6B7280]">
            Open or delete any project from your workspace
          </p>
          <div className="mt-4 max-h-80 space-y-2 overflow-y-auto">
            {projects.length === 0 ? (
              <p className="py-4 text-xs text-[#6B7280]">No projects created yet.</p>
            ) : (
              projects.map((p) => (
                <div
                  key={p.id}
                  className="flex w-full items-center justify-between gap-2 rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-3 py-2.5 transition hover:border-[#22C55E]/50 hover:bg-[#DCEADF]/40"
                >
                  <button
                    type="button"
                    onClick={() => dispatch(setActiveProjectId(p.id))}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="truncate text-xs font-semibold text-[#111827]">
                      {p.title}
                    </p>
                    <p className="text-[10px] text-[#6B7280]">
                      {p.aspectRatio} · {p.stylePreset}
                    </p>
                  </button>
                  <span className="shrink-0 rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-semibold text-[#92400E]">
                    {p.status}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setPendingDeleteProject({ id: p.id, title: p.title })
                    }
                    title={`Delete ${p.title}`}
                    className="shrink-0 rounded-full p-1 text-gray-400 hover:bg-red-50 hover:text-[#EF4444]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
      </div>

      <ConfirmModal
        open={Boolean(pendingDeleteProject)}
        title="Delete Project?"
        description={`Permanently delete "${pendingDeleteProject?.title}" and all its generated scenes, audio, and videos?`}
        onCancel={() => setPendingDeleteProject(null)}
        onConfirm={async () => {
          if (!pendingDeleteProject) return;
          await deleteProject(pendingDeleteProject.id).unwrap();
          dispatch(
            pushToast({
              title: 'Project deleted',
              message: pendingDeleteProject.title,
              variant: 'info',
            }),
          );
          setPendingDeleteProject(null);
        }}
      />
    </div>
  );
}

