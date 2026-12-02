import {
  ASPECT_RATIOS,
  AUTO_PILOT_MACRO_IDS,
  AspectRatio,
  AutoPilotMacroId,
  BatchDTO,
  BatchProjectSummaryDTO,
  OPUSCAR_STYLES,
  PUBLISH_PLATFORMS,
  PublishPlatform,
} from '@studio/shared-types';
import {
  Calendar,
  CheckCircle2,
  Clapperboard,
  Clock,
  FileStack,
  Layers,
  Loader2,
  Pause,
  Play,
  Plus,
  Rocket,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import { useAppDispatch } from '@/app/store';
import { VoiceSelector } from '@/features/audio/components/VoiceSelector';
import { setActiveProjectId } from '@/features/projects/projectsSlice';
import { useGetSocialAccountsQuery } from '@/features/publish/publishApi';
import { useGetBrandKitsQuery } from '@/features/vault/vaultApi';
import { ConfirmModal } from '@/shared/ui/ConfirmModal';
import { pushToast } from '@/shared/ui/toastSlice';
import {
  useCreateBatchMutation,
  useDeleteBatchMutation,
  useGetBatchesQuery,
  usePauseBatchMutation,
  useResumeBatchMutation,
} from './batchesApi';

interface ScriptRow {
  id: string;
  title: string;
  rawScript: string;
}

const STYLE_PRESETS = OPUSCAR_STYLES.map((s) => ({
  value: s.id,
  label: `${s.label} — ${s.category}`,
}));

const MACRO_LABELS: Record<AutoPilotMacroId, string> = {
  VIRAL_SHORTS: '⚡ Viral Fast-Paced Shorts',
  CINEMATIC: '🎬 Cinematic Polish',
  AUTO_SFX: '🔊 Auto-Add Transition SFX',
  HOOK_BOOSTER: '🎯 Hook Booster (First 3s)',
};

const INTERVAL_OPTIONS = [
  { hours: 6, label: 'Every 6 Hours' },
  { hours: 12, label: 'Every 12 Hours' },
  { hours: 24, label: 'Every 24 Hours (Daily)' },
  { hours: 48, label: 'Every 48 Hours' },
  { hours: 72, label: 'Every 3 Days' },
];

function defaultStartLocalInput(): string {
  const dt = new Date(Date.now() + 3600_000);
  dt.setMinutes(0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

function makeEmptyRow(index: number): ScriptRow {
  return {
    id: `row_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    title: `Episode ${index}`,
    rawScript: '',
  };
}

function formatScheduledBadge(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function getProjectStatusBadge(proj: BatchProjectSummaryDTO): {
  label: string;
  className: string;
  spinning?: boolean;
} {
  if (proj.autoPilotState === 'FAILED') {
    return {
      label: 'Failed',
      className: 'bg-red-50 text-[#EF4444] border-red-200',
    };
  }
  if (proj.autoPilotState === 'COMPLETED' || proj.status === 'DONE') {
    if (proj.scheduledAt && proj.currentStage === 'PUBLISHED') {
      return {
        label: `Scheduled for ${formatScheduledBadge(proj.scheduledAt)}`,
        className: 'bg-[#22C55E]/15 text-[#15803D] border-[#22C55E]/30',
      };
    }
    if (proj.currentStage === 'PUBLISHED') {
      return {
        label: 'Published',
        className: 'bg-[#22C55E]/15 text-[#15803D] border-[#22C55E]/30',
      };
    }
    return {
      label: 'Ready for Publish',
      className: 'bg-[#DCEADF] text-[#15803D] border-[#C8DEC9]',
    };
  }
  if (proj.status === 'RENDERING' || proj.currentStage === 'RENDERING') {
    return {
      label: `Rendering ${proj.progress}%`,
      className: 'bg-[#FEF3C7] text-[#92400E] border-amber-200',
      spinning: true,
    };
  }
  if (proj.status === 'GENERATING' || proj.currentStage === 'ASSET_GENERATION') {
    return {
      label: 'Generating Audio & Visuals',
      className: 'bg-[#DCEADF] text-[#15803D] border-[#C8DEC9]',
      spinning: true,
    };
  }
  if (proj.status === 'ANALYZING' || proj.currentStage === 'SCRIPT_ANALYSIS') {
    return {
      label: 'Analyzing Script',
      className: 'bg-[#DCEADF] text-[#15803D] border-[#C8DEC9]',
      spinning: true,
    };
  }
  if (proj.autoPilotState === 'PAUSED') {
    return {
      label: 'Paused',
      className: 'bg-gray-100 text-[#6B7280] border-[#E6EBE8]',
    };
  }
  return {
    label: 'Queued',
    className: 'bg-gray-100 text-[#6B7280] border-[#E6EBE8]',
  };
}

export function BatchFactoryPage() {
  const dispatch = useAppDispatch();
  const { data: brandKits = [] } = useGetBrandKitsQuery();
  const { data: socialAccounts = [] } = useGetSocialAccountsQuery();

  const { data: initialBatches = [] } = useGetBatchesQuery();
  const hasActiveBatch = useMemo(
    () =>
      initialBatches.some(
        (b) => b.status === 'QUEUED' || b.status === 'PROCESSING',
      ),
    [initialBatches],
  );
  const { data: batches = initialBatches } = useGetBatchesQuery(undefined, {
    pollingInterval: hasActiveBatch ? 4000 : 0,
  });

  const [createBatch, { isLoading: isCreating, error: createError }] =
    useCreateBatchMutation();
  const [pauseBatch, { isLoading: isPausing }] = usePauseBatchMutation();
  const [resumeBatch, { isLoading: isResuming }] = useResumeBatchMutation();
  const [deleteBatch, { isLoading: isDeletingBatch }] = useDeleteBatchMutation();
  const [pendingDeleteBatch, setPendingDeleteBatch] = useState<BatchDTO | null>(null);

  const [batchName, setBatchName] = useState('');
  const [brandKitId, setBrandKitId] = useState('');
  const [stylePreset, setStylePreset] = useState('cinematic_history');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('9:16');
  const [voiceId, setVoiceId] = useState('en-US-AriaNeural');
  const [macroId, setMacroId] = useState<AutoPilotMacroId>('VIRAL_SHORTS');
  const [startDateLocal, setStartDateLocal] = useState(defaultStartLocalInput);
  const [intervalHours, setIntervalHours] = useState(24);
  const [stopBeforePublish, setStopBeforePublish] = useState(true);
  const [targetPlatforms, setTargetPlatforms] = useState<PublishPlatform[]>([]);

  const [composerMode, setComposerMode] = useState<'rows' | 'bulk'>('rows');
  const [bulkText, setBulkText] = useState('');
  const [rows, setRows] = useState<ScriptRow[]>([
    makeEmptyRow(1),
    makeEmptyRow(2),
  ]);

  const connectedPlatforms = useMemo(
    () =>
      new Set(
        socialAccounts.filter((a) => a.isConnected).map((a) => a.platform),
      ),
    [socialAccounts],
  );

  const handleSelectBrandKit = (id: string) => {
    setBrandKitId(id);
    const kit = brandKits.find((k) => k.id === id);
    if (kit) {
      if (kit.defaultStylePreset) setStylePreset(kit.defaultStylePreset);
      if (kit.defaultVoiceId) setVoiceId(kit.defaultVoiceId);
    }
  };

  const togglePlatform = (platform: PublishPlatform) => {
    setTargetPlatforms((prev) =>
      prev.includes(platform)
        ? prev.filter((p) => p !== platform)
        : [...prev, platform],
    );
  };

  const handleParseBulkIntoRows = () => {
    const blocks = bulkText
      .split(/\n-{3,}\n|^-{3,}$/m)
      .map((b) => b.trim())
      .filter((b) => b.length >= 10);

    if (blocks.length === 0) return;

    const parsed: ScriptRow[] = blocks.map((block, index) => {
      const lines = block.split('\n');
      const firstLine = lines[0]?.trim() ?? '';
      if (firstLine.startsWith('#')) {
        const title = firstLine.replace(/^#+\s*/, '').trim() || `Episode ${index + 1}`;
        const rawScript = lines.slice(1).join('\n').trim() || block;
        return {
          id: `bulk_${Date.now()}_${index}`,
          title,
          rawScript,
        };
      }
      return {
        id: `bulk_${Date.now()}_${index}`,
        title: `${batchName.trim() || 'Series'} — Ep ${index + 1}`,
        rawScript: block,
      };
    });

    setRows(parsed);
    setComposerMode('rows');
  };

  const validItems = rows
    .map((r) => ({ title: r.title.trim(), rawScript: r.rawScript.trim() }))
    .filter((r) => r.title.length >= 2 && r.rawScript.length >= 10);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (batchName.trim().length < 2 || validItems.length === 0) return;

    const parsedDate = startDateLocal ? new Date(startDateLocal) : new Date();
    const safeIso = Number.isNaN(parsedDate.getTime())
      ? new Date().toISOString()
      : parsedDate.toISOString();

    await createBatch({
      name: batchName.trim(),
      items: validItems,
      brandKitId: brandKitId || null,
      stylePreset,
      aspectRatio,
      voiceId,
      macroId,
      scheduleConfig: {
        startDate: safeIso,
        intervalHours,
        targetPlatforms,
        stopBeforePublish,
      },
    }).unwrap();

    setBatchName('');
    setBulkText('');
    setRows([makeEmptyRow(1), makeEmptyRow(2)]);
  };

  const errorMessage =
    createError && 'data' in createError
      ? ((createError.data as { error?: { message?: string } })?.error?.message ??
        'Batch launch failed')
      : createError
        ? 'Failed to create batch'
        : null;

  return (
    <div className="space-y-5">
      {/* Dark Hero Header */}
      <div
        className="rounded-2xl border border-white/10 bg-[#0C140F] p-6 text-white shadow-sm"
        style={{
          backgroundImage:
            'radial-gradient(circle at 90% 10%, rgba(34, 197, 94, 0.18), transparent 45%)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#152019] text-[#22C55E] ring-1 ring-[#22C55E]/30">
              <Layers className="h-5 w-5" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-semibold tracking-tight text-white">
                  Batch Series Factory
                </h2>
                <span className="rounded-full bg-[#22C55E]/15 px-2.5 py-0.5 text-[10px] font-semibold text-[#22C55E]">
                  Sequential CPU/RAM Guard
                </span>
              </div>
              <p className="mt-0.5 text-xs text-gray-400">
                Submit a full content series at once. BullMQ processes 1 episode end-to-end at a time so local Docker stays fast &amp; stable.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="rounded-xl border border-white/10 bg-[#152019] px-3 py-1.5 font-medium text-gray-300">
              {batches.length} Series Created
            </span>
            <span className="rounded-xl border border-[#22C55E]/30 bg-[#152019] px-3 py-1.5 font-semibold text-[#22C55E]">
              {batches.filter((b) => b.status === 'PROCESSING' || b.status === 'QUEUED').length}{' '}
              Active
            </span>
          </div>
        </div>
      </div>

      {/* Main Composer Grid */}
      <form onSubmit={(e) => void handleSubmit(e)} className="grid grid-cols-12 gap-5">
        {/* Global Settings Bar (5 cols on lg) */}
        <div className="col-span-12 space-y-4 rounded-2xl border border-[#E6EBE8] bg-white p-5 shadow-sm lg:col-span-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#111827]">
              1. Series Settings &amp; Cadence
            </h3>
            <span className="rounded-full bg-[#DCEADF] px-2.5 py-0.5 text-[10px] font-semibold text-[#15803D]">
              Auto-Pilot
            </span>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
              Series Name
            </label>
            <input
              type="text"
              required
              value={batchName}
              onChange={(e) => setBatchName(e.target.value)}
              placeholder="e.g., History of Trains — Week 1"
              className="w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-3.5 py-2.5 text-xs text-[#111827] placeholder-gray-400 focus:border-[#22C55E] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                Brand Kit (Optional)
              </label>
              <select
                value={brandKitId}
                onChange={(e) => handleSelectBrandKit(e.target.value)}
                className="w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-3 py-2 text-xs text-[#111827] focus:border-[#22C55E] focus:bg-white focus:outline-none"
              >
                <option value="">No Brand Kit</option>
                {brandKits.map((kit) => (
                  <option key={kit.id} value={kit.id}>
                    {kit.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                Style Preset
              </label>
              <select
                value={stylePreset}
                onChange={(e) => setStylePreset(e.target.value)}
                className="w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-3 py-2 text-xs text-[#111827] focus:border-[#22C55E] focus:bg-white focus:outline-none"
              >
                {STYLE_PRESETS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                Aspect Ratio
              </label>
              <div className="flex gap-2">
                {ASPECT_RATIOS.map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => setAspectRatio(ratio)}
                    className={`flex-1 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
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
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                Auto-Pilot Macro
              </label>
              <select
                value={macroId}
                onChange={(e) => setMacroId(e.target.value as AutoPilotMacroId)}
                className="w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-3 py-2 text-xs text-[#111827] focus:border-[#22C55E] focus:bg-white focus:outline-none"
              >
                {AUTO_PILOT_MACRO_IDS.map((id) => (
                  <option key={id} value={id}>
                    {MACRO_LABELS[id]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
              Default Narrator Voice
            </label>
            <VoiceSelector value={voiceId} onChange={setVoiceId} />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                <Calendar className="h-3 w-3" />
                Episode 1 Schedule
              </label>
              <input
                type="datetime-local"
                value={startDateLocal}
                onChange={(e) => setStartDateLocal(e.target.value)}
                className="w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-3 py-2 text-xs text-[#111827] focus:border-[#22C55E] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                <Clock className="h-3 w-3" />
                Publish Interval
              </label>
              <select
                value={intervalHours}
                onChange={(e) => setIntervalHours(Number(e.target.value))}
                className="w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-3 py-2 text-xs text-[#111827] focus:border-[#22C55E] focus:bg-white focus:outline-none"
              >
                {INTERVAL_OPTIONS.map((opt) => (
                  <option key={opt.hours} value={opt.hours}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-[#111827]">
                  Hold Before Publishing (Safe Review)
                </p>
                <p className="text-[11px] text-[#6B7280]">
                  Render MP4 + Thumbnail automatically, then wait for 1-click approval.
                </p>
              </div>
              <input
                type="checkbox"
                checked={stopBeforePublish}
                onChange={(e) => setStopBeforePublish(e.target.checked)}
                className="h-4 w-4 accent-[#22C55E]"
              />
            </div>

            {!stopBeforePublish && (
              <div>
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                  Auto-Schedule Target Platforms
                </p>
                <div className="flex flex-wrap gap-2">
                  {PUBLISH_PLATFORMS.map((platform) => {
                    const isConnected = connectedPlatforms.has(platform);
                    const checked = targetPlatforms.includes(platform);
                    return (
                      <button
                        key={platform}
                        type="button"
                        disabled={!isConnected}
                        onClick={() => togglePlatform(platform)}
                        title={
                          isConnected
                            ? `Schedule on ${platform}`
                            : 'Connect account in Settings first'
                        }
                        className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                          !isConnected
                            ? 'cursor-not-allowed border-[#E6EBE8] bg-white text-gray-400'
                            : checked
                              ? 'border-[#22C55E] bg-[#DCEADF] text-[#15803D]'
                              : 'border-[#E6EBE8] bg-white text-[#111827] hover:border-gray-300'
                        }`}
                      >
                        {platform}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Multi-Script Composer (7 cols on lg) */}
        <div className="col-span-12 flex flex-col justify-between rounded-2xl border border-[#E6EBE8] bg-white p-5 shadow-sm lg:col-span-7">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-[#111827]">
                  2. Episode Scripts ({validItems.length} valid)
                </h3>
                <p className="text-xs text-[#6B7280]">
                  Add scripts row by row or paste a multi-episode dump separated by{' '}
                  <code>---</code>.
                </p>
              </div>

              <div className="inline-flex rounded-full border border-[#E6EBE8] bg-[#F5F7F6] p-1">
                <button
                  type="button"
                  onClick={() => setComposerMode('rows')}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                    composerMode === 'rows'
                      ? 'bg-[#0F1712] text-white'
                      : 'text-[#6B7280] hover:text-[#111827]'
                  }`}
                >
                  Episode Rows ({rows.length})
                </button>
                <button
                  type="button"
                  onClick={() => setComposerMode('bulk')}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                    composerMode === 'bulk'
                      ? 'bg-[#0F1712] text-white'
                      : 'text-[#6B7280] hover:text-[#111827]'
                  }`}
                >
                  Bulk Paste (---)
                </button>
              </div>
            </div>

            {composerMode === 'bulk' ? (
              <div className="space-y-3">
                <textarea
                  rows={12}
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  placeholder={`# Ep 1: First Steam Engine\nIn 1804, a cast-iron monster rolled onto Welsh rails...\n---\n# Ep 2: Fastest Bullet Train\nAt 320 km/h, aerodynamics became everything...`}
                  className="w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] p-3.5 font-mono text-xs text-[#111827] placeholder-gray-400 focus:border-[#22C55E] focus:bg-white focus:outline-none"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleParseBulkIntoRows}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#DCEADF] px-4 py-2 text-xs font-semibold text-[#15803D] transition hover:bg-[#C8DEC9]"
                  >
                    <FileStack className="h-3.5 w-3.5" />
                    Split &amp; Import Scripts into Rows
                  </button>
                </div>
              </div>
            ) : (
              <div className="max-h-[430px] space-y-3 overflow-y-auto pr-1">
                {rows.map((row, idx) => (
                  <div
                    key={row.id}
                    className="rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] p-3.5"
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="rounded-full bg-[#0D1710] px-2.5 py-0.5 text-[10px] font-bold text-[#22C55E]">
                        EP {idx + 1}
                      </span>
                      <input
                        type="text"
                        required
                        value={row.title}
                        onChange={(e) =>
                          setRows((prev) =>
                            prev.map((item) =>
                              item.id === row.id
                                ? { ...item, title: e.target.value }
                                : item,
                            ),
                          )
                        }
                        placeholder={`Episode ${idx + 1} title`}
                        className="flex-1 rounded-lg border border-[#E6EBE8] bg-white px-3 py-1.5 text-xs font-semibold text-[#111827] focus:border-[#22C55E] focus:outline-none"
                      />
                      {rows.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setRows((prev) => prev.filter((item) => item.id !== row.id))
                          }
                          aria-label={`Remove episode ${idx + 1}`}
                          className="rounded-lg p-1.5 text-[#6B7280] transition hover:bg-red-50 hover:text-[#EF4444]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <textarea
                      rows={3}
                      required
                      value={row.rawScript}
                      onChange={(e) =>
                        setRows((prev) =>
                          prev.map((item) =>
                            item.id === row.id
                              ? { ...item, rawScript: e.target.value }
                              : item,
                          ),
                        )
                      }
                      placeholder="Paste narration script for this episode (min 10 characters)..."
                      className="w-full rounded-lg border border-[#E6EBE8] bg-white p-2.5 text-xs text-[#111827] placeholder-gray-400 focus:border-[#22C55E] focus:outline-none"
                    />
                  </div>
                ))}

                <button
                  type="button"
                  onClick={() => setRows((prev) => [...prev, makeEmptyRow(prev.length + 1)])}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#C8DEC9] bg-[#DCEADF]/40 py-2.5 text-xs font-semibold text-[#15803D] transition hover:bg-[#DCEADF]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Another Episode Script
                </button>
              </div>
            )}
          </div>

          <div className="mt-4 space-y-3 border-t border-[#E6EBE8] pt-4">
            {errorMessage && (
              <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-[#EF4444]">
                {errorMessage}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-[#6B7280]">
                <span className="font-semibold text-[#111827]">{validItems.length}</span>{' '}
                episode{validItems.length === 1 ? '' : 's'} queued sequentially ·{' '}
                {intervalHours}h cadence
              </div>

              <button
                type="submit"
                disabled={isCreating || batchName.trim().length < 2 || validItems.length === 0}
                className="inline-flex items-center gap-2 rounded-full bg-[#0F1712] px-6 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#1C2A21] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {isCreating ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#22C55E]" />
                ) : (
                  <Rocket className="h-4 w-4 text-[#22C55E]" />
                )}
                Launch Batch Series
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Live Batch Progress Board */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#15803D]" />
            <h3 className="text-sm font-semibold text-[#111827]">
              Live Batch Progress Board
            </h3>
          </div>
          {hasActiveBatch && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCEADF] px-3 py-1 text-[11px] font-semibold text-[#15803D]">
              <Loader2 className="h-3 w-3 animate-spin" />
              Live Sequential Telemetry (4s)
            </span>
          )}
        </div>

        {batches.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#E6EBE8] bg-white p-10 text-center text-xs text-[#6B7280]">
            No batch series launched yet. Add scripts above to schedule your first automated video series.
          </div>
        ) : (
          <div className="space-y-4">
            {batches.map((batch: BatchDTO) => {
              const projects = batch.projects ?? [];
              const completedCount = projects.filter(
                (p) => p.autoPilotState === 'COMPLETED' || p.status === 'DONE',
              ).length;

              return (
                <div
                  key={batch.id}
                  className="rounded-2xl border border-[#E6EBE8] bg-white p-5 shadow-sm"
                >
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#E6EBE8] pb-3.5">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-sm font-semibold text-[#111827]">
                          {batch.name}
                        </h4>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            batch.status === 'COMPLETED'
                              ? 'bg-[#22C55E]/15 text-[#15803D]'
                              : batch.status === 'PROCESSING'
                                ? 'bg-[#FEF3C7] text-[#92400E]'
                                : batch.status === 'PAUSED'
                                  ? 'bg-gray-100 text-[#6B7280]'
                                  : 'bg-[#DCEADF] text-[#15803D]'
                          }`}
                        >
                          {batch.status}
                        </span>
                        <span className="rounded-full bg-[#F5F7F6] px-2.5 py-0.5 text-[10px] font-medium text-[#6B7280]">
                          {completedCount}/{projects.length} Complete · {batch.aspectRatio}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-[#6B7280]">
                        Every {batch.scheduleConfig.intervalHours}h starting{' '}
                        {formatScheduledBadge(batch.scheduleConfig.startDate)} · Macro:{' '}
                        {batch.macroId ?? 'None'}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {(batch.status === 'PROCESSING' || batch.status === 'QUEUED') && (
                        <button
                          type="button"
                          disabled={isPausing}
                          onClick={() => void pauseBatch(batch.id)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-[#E6EBE8] bg-[#F5F7F6] px-3.5 py-1.5 text-xs font-semibold text-[#111827] hover:bg-gray-100"
                        >
                          <Pause className="h-3.5 w-3.5" />
                          Pause Batch
                        </button>
                      )}
                      {batch.status === 'PAUSED' && (
                        <button
                          type="button"
                          disabled={isResuming}
                          onClick={() => void resumeBatch(batch.id)}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#0F1712] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1C2A21]"
                        >
                          <Play className="h-3.5 w-3.5 text-[#22C55E]" />
                          Resume Batch
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setPendingDeleteBatch(batch)}
                        title="Delete batch"
                        className="rounded-full border border-[#E6EBE8] bg-[#F5F7F6] p-1.5 text-[#EF4444] hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {projects.map((proj, idx) => {
                      const badge = getProjectStatusBadge(proj);
                      const isCurrent = batch.currentProjectId === proj.id;

                      return (
                        <div
                          key={proj.id}
                          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 transition ${
                            isCurrent
                              ? 'border-[#22C55E]/50 bg-[#DCEADF]/35'
                              : 'border-[#E6EBE8] bg-[#F5F7F6]'
                          }`}
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-3">
                            {proj.thumbnailUrl ? (
                              <img
                                src={proj.thumbnailUrl}
                                alt={proj.title}
                                className="h-10 w-14 shrink-0 rounded-lg border border-[#E6EBE8] object-cover"
                              />
                            ) : (
                              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#0D1710] text-[11px] font-bold text-[#22C55E]">
                                #{idx + 1}
                              </span>
                            )}

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="truncate text-xs font-semibold text-[#111827]">
                                  {proj.title}
                                </p>
                                <span
                                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${badge.className}`}
                                >
                                  {badge.spinning && (
                                    <Loader2 className="h-2.5 w-2.5 animate-spin" />
                                  )}
                                  {!badge.spinning &&
                                    (proj.autoPilotState === 'COMPLETED' ||
                                      proj.status === 'DONE') && (
                                      <CheckCircle2 className="h-2.5 w-2.5" />
                                    )}
                                  {badge.label}
                                </span>
                              </div>

                              <div className="mt-1.5 flex items-center gap-3">
                                <div className="h-1.5 max-w-[200px] flex-1 overflow-hidden rounded-full bg-gray-200">
                                  <div
                                    className={`h-full transition-all ${
                                      proj.autoPilotState === 'FAILED'
                                        ? 'bg-[#EF4444]'
                                        : 'bg-[#22C55E]'
                                    }`}
                                    style={{ width: `${proj.progress}%` }}
                                  />
                                </div>
                                {proj.scheduledAt && (
                                  <span className="text-[11px] text-[#6B7280]">
                                    Slot: {formatScheduledBadge(proj.scheduledAt)}
                                  </span>
                                )}
                              </div>

                              {proj.errorMessage && (
                                <p className="mt-1 text-[11px] text-[#EF4444]">
                                  {proj.errorMessage}
                                </p>
                              )}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => dispatch(setActiveProjectId(proj.id))}
                            className="inline-flex items-center gap-1.5 rounded-full border border-[#E6EBE8] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#111827] hover:bg-[#DCEADF]"
                          >
                            <Clapperboard className="h-3.5 w-3.5 text-[#15803D]" />
                            Studio
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmModal
        open={Boolean(pendingDeleteBatch)}
        title={`Delete Batch "${pendingDeleteBatch?.name}"?`}
        description="Removes this batch series tracker (individual generated projects stay available unless deleted)."
        isLoading={isDeletingBatch}
        onCancel={() => setPendingDeleteBatch(null)}
        onConfirm={async () => {
          if (!pendingDeleteBatch) return;
          await deleteBatch(pendingDeleteBatch.id).unwrap();
          dispatch(pushToast({ title: 'Batch deleted', variant: 'info' }));
          setPendingDeleteBatch(null);
        }}
      />
    </div>
  );
}
