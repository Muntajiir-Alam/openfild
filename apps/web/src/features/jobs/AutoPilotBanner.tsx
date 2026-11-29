import {
  AutoPilotProgressPayload,
  ProjectDTO,
} from '@studio/shared-types';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Pause,
  Play,
  Rocket,
  Zap,
} from 'lucide-react';
import {
  usePauseAutoPilotMutation,
  useResumeAutoPilotMutation,
  useStartAutoPilotMutation,
} from '@/features/projects/projectsApi';

interface AutoPilotBannerProps {
  project: ProjectDTO;
  liveAutoPilot: AutoPilotProgressPayload | null;
  onJumpToPublish?: () => void;
}

const STAGE_PROGRESS_MAP: Record<string, number> = {
  INITIALIZING: 5,
  SCRIPT_ANALYSIS: 18,
  ASSET_GENERATION: 48,
  RENDERING: 78,
  AUTO_PUBLISHING: 92,
  READY_FOR_PUBLISH: 100,
  PUBLISHED: 100,
};

export function AutoPilotBanner({
  project,
  liveAutoPilot,
  onJumpToPublish,
}: AutoPilotBannerProps) {
  const [pauseAutoPilot, { isLoading: isPausing }] = usePauseAutoPilotMutation();
  const [resumeAutoPilot, { isLoading: isResuming }] = useResumeAutoPilotMutation();
  const [startAutoPilot, { isLoading: isStarting }] = useStartAutoPilotMutation();

  const ap = project.autoPilot;
  const state = liveAutoPilot?.state ?? ap?.state ?? 'IDLE';
  const stage = liveAutoPilot?.stage ?? ap?.currentStage ?? 'INITIALIZING';
  const progress =
    liveAutoPilot?.progress ?? STAGE_PROGRESS_MAP[stage] ?? (state === 'COMPLETED' ? 100 : 10);

  if (!ap?.enabled && state === 'IDLE') {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#C8DEC9] bg-[#DCEADF] px-5 py-3.5 shadow-sm">
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0D1710] text-[#22C55E]">
            <Zap className="h-4 w-4" />
          </span>
          <div>
            <p className="text-xs font-semibold text-[#111827]">
              Full Auto-Pilot Available
            </p>
            <p className="text-[11px] text-[#15803D]">
              Run remaining stages automatically (Assets → Viral Macro → 1080p MP4 Render).
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={isStarting}
          onClick={() =>
            void startAutoPilot({
              id: project.id,
              body: { macroId: 'VIRAL_SHORTS', stopBeforePublish: true },
            })
          }
          className="inline-flex items-center gap-1.5 rounded-full bg-[#0F1712] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#1C2A21] disabled:opacity-50"
        >
          <Rocket className="h-3.5 w-3.5 text-[#22C55E]" />
          {isStarting ? 'Starting...' : 'Run Auto-Pilot Now'}
        </button>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-2xl border border-white/10 bg-[#0D1710] p-4 text-white shadow-md"
      style={{
        backgroundImage:
          'radial-gradient(circle at 100% 0%, rgba(34, 197, 94, 0.18), transparent 55%)',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#152019] ring-1 ring-white/10">
            {state === 'RUNNING' ? (
              <Loader2 className="h-4 w-4 animate-spin text-[#22C55E]" />
            ) : state === 'COMPLETED' ? (
              <CheckCircle2 className="h-4 w-4 text-[#22C55E]" />
            ) : state === 'FAILED' ? (
              <AlertCircle className="h-4 w-4 text-[#EF4444]" />
            ) : (
              <Pause className="h-4 w-4 text-[#FEF3C7]" />
            )}
          </span>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-white">
                ⚡ Full Auto-Pilot · {state}
              </span>
              {ap?.macroId && (
                <span className="rounded-full bg-[#22C55E]/20 px-2 py-0.5 text-[10px] font-semibold text-[#22C55E]">
                  {ap.macroId}
                </span>
              )}
              <span className="rounded-full bg-white/10 px-2 py-0.5 font-mono text-[10px] text-gray-200">
                Stage: {stage}
              </span>
            </div>

            <p className="mt-0.5 text-[11px] text-gray-300">
              {state === 'FAILED'
                ? `Failed at ${ap?.failedStage ?? stage}: ${ap?.errorMessage ?? 'Please retry the failed scene and click Resume.'}`
                : liveAutoPilot?.message ??
                  (state === 'COMPLETED'
                    ? 'All automated stages finished! Review your rendered MP4 and publish.'
                    : state === 'PAUSED'
                      ? 'Auto-Pilot paused — resume whenever ready.'
                      : 'Executing automated BullMQ orchestration...')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono text-xs font-semibold text-[#22C55E]">
            {progress}%
          </span>

          {state === 'RUNNING' && (
            <button
              type="button"
              disabled={isPausing}
              onClick={() => void pauseAutoPilot(project.id)}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20 disabled:opacity-50"
            >
              <Pause className="h-3.5 w-3.5 text-[#FEF3C7]" />
              Pause Auto-Pilot
            </button>
          )}

          {(state === 'PAUSED' || state === 'FAILED') && (
            <button
              type="button"
              disabled={isResuming}
              onClick={() => void resumeAutoPilot(project.id)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#22C55E] px-4 py-1.5 text-xs font-semibold text-[#0C140F] transition hover:bg-emerald-400 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              Resume Auto-Pilot
            </button>
          )}

          {state === 'COMPLETED' && onJumpToPublish && (
            <button
              type="button"
              onClick={onJumpToPublish}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#22C55E] px-4 py-1.5 text-xs font-semibold text-[#0C140F] transition hover:bg-emerald-400"
            >
              Review &amp; Publish
            </button>
          )}
        </div>
      </div>

      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
        <motion.div
          className={`h-full rounded-full ${
            state === 'FAILED' ? 'bg-[#EF4444]' : 'bg-[#22C55E]'
          }`}
          initial={{ width: 0 }}
          animate={{ width: `${Math.max(4, progress)}%` }}
          transition={{ duration: 0.35 }}
        />
      </div>
    </motion.div>
  );
}
