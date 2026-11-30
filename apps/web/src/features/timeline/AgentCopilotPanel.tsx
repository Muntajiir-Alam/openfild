import { AgentMacroId, ProjectDTO, TimelineAction } from '@studio/shared-types';
import { Lock, Loader2, RotateCcw, Send, Sparkles, Undo2 } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/store';
import { useAgentEditProjectMutation } from '@/features/projects/projectsApi';
import {
  applyAgentActions,
  revertAgentAction,
  undoTimeline,
} from './timelineSlice';

interface AgentCopilotPanelProps {
  project: ProjectDTO;
}

interface MacroPreset {
  id: AgentMacroId;
  label: string;
  instruction: string;
}

const AGENT_MACROS: MacroPreset[] = [
  {
    id: 'VIRAL_SHORTS',
    label: '⚡ Viral Fast-Paced Shorts',
    instruction:
      'Trim slow gaps, set 2 words per caption chunk, alternate zoom_in/zoom_out/dynamic_action motions, and add subtle whoosh SFX on every 2nd cut.',
  },
  {
    id: 'CINEMATIC',
    label: '🎬 Cinematic Polish',
    instruction:
      'Apply smooth zoom_in/pan_right motions, set BGM volume to 0.14, enable film-grain & vignette overlay, and use clean 3-word centered captions.',
  },
  {
    id: 'AUTO_SFX',
    label: '🔊 Auto-Add Transition SFX',
    instruction:
      'Insert whoosh on scene cuts, pop on hook/emphasis moments, and a riser leading into the climax scene.',
  },
  {
    id: 'FIX_BORING',
    label: '✨ Fix Boring / Static Scenes',
    instruction:
      'Scan timeline for static camera motions or slow scenes >5.5s, upgrade motions, and tighten pacing or suggest visual regeneration.',
  },
  {
    id: 'HOOK_BOOSTER',
    label: '🎯 Hook Booster (First 3 Seconds)',
    instruction:
      'Force dynamic_action motion on Scene 1, add opening riser and pop SFX, and highlight captions in #22C55E emerald.',
  },
];

function describeActionTarget(
  action: TimelineAction,
  sceneIndexById: Map<string, number>,
): string {
  if ('sceneId' in action && action.sceneId) {
    const num = sceneIndexById.get(action.sceneId);
    const sceneLabel = num ? `Scene ${num}` : action.sceneId.slice(-4);
    if (action.type === 'SET_CAPTION_TEMPLATE') {
      return `${action.templateId} (${sceneLabel})`;
    }
    if (action.type === 'SET_CLIP_KEYFRAMES') {
      return `${action.keyframes.length} Keyframes (${sceneLabel})`;
    }
    if (action.type === 'SET_SPLIT_LAYOUT') {
      return `${action.layoutMode} (${sceneLabel})`;
    }
    if (action.type === 'ADD_WIDGET') {
      return `${action.widgetType} (${sceneLabel})`;
    }
    if (action.type === 'SET_SCENE_TRANSITION') {
      return `TRANSITION: ${action.transitionType} (${sceneLabel})`;
    }
    if (action.type === 'ADD_FOREGROUND_CUTOUT') {
      return `2.5D CUTOUT (${sceneLabel})`;
    }
    return `${action.type} · ${sceneLabel}`;
  }
  if (action.type === 'SET_CAPTION_TEMPLATE') {
    return `TEMPLATE: ${action.templateId} (Global)`;
  }
  if (action.type === 'ADD_WIDGET') {
    return `WIDGET: ${action.widgetType}`;
  }
  if (action.type === 'APPLY_VIBE') {
    return `VIBE: ${action.vibeId}`;
  }
  if (action.type === 'APPLY_PALETTE') {
    return `PALETTE: ${action.primaryAccent}`;
  }
  if (action.type === 'SYNC_CUTS_TO_BEATS') {
    return 'BEAT SYNC: Snap Unlocked Cuts';
  }
  return action.type;
}

export function AgentCopilotPanel({ project }: AgentCopilotPanelProps) {
  const dispatch = useAppDispatch();
  const present = useAppSelector((state) => state.timeline.present);
  const agentFeed = useAppSelector((state) => state.timeline.agentFeed);
  const pastLength = useAppSelector((state) => state.timeline.past.length);

  const [instruction, setInstruction] = useState('');
  const [runningMacroId, setRunningMacroId] = useState<AgentMacroId | null>(null);
  const [agentError, setAgentError] = useState<string | null>(null);

  const [agentEdit, { isLoading: isThinking }] = useAgentEditProjectMutation();

  if (!present) return null;

  const sceneIndexById = new Map(
    present.visualTrack.map((v, idx) => [v.sceneId, idx + 1]),
  );

  const executeAgentRequest = async (params: {
    instructionText: string;
    macroId?: AgentMacroId;
  }) => {
    setAgentError(null);
    if (params.macroId) {
      setRunningMacroId(params.macroId);
    }

    try {
      const response = await agentEdit({
        id: project.id,
        instruction: params.instructionText,
        macroId: params.macroId,
        currentTimeline: present,
      }).unwrap();

      dispatch(
        applyAgentActions({
          summary: response.summary,
          actions: response.actions,
          instructionText: params.instructionText,
        }),
      );

      if (!params.macroId) {
        setInstruction('');
      }
    } catch (err) {
      const msg =
        err && typeof err === 'object' && 'data' in err
          ? ((err as { data?: { error?: { message?: string } } }).data?.error
              ?.message ?? 'AI Copilot failed to generate edits.')
          : err instanceof Error
            ? err.message
            : 'AI Copilot failed to generate edits.';
      setAgentError(msg);
    } finally {
      setRunningMacroId(null);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const clean = instruction.trim();
    if (!clean || isThinking) return;
    await executeAgentRequest({ instructionText: clean });
  };

  return (
    <div className="flex flex-1 flex-col justify-between gap-3 overflow-y-auto p-4">
      <div className="space-y-3 overflow-y-auto pr-0.5">
        <div className="rounded-xl border border-[#C8DEC9] bg-[#DCEADF] p-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-[#15803D]">
            <Sparkles className="h-3.5 w-3.5" />
            Agent-First + Surgical Lock Respect
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-[#111827]/80">
            Locked clips (🔒) are protected automatically unless you say{' '}
            <em>&quot;change Scene N even if locked&quot;</em>. Revert individual actions below.
          </p>
        </div>

        {/* Copilot Feed Cards with Surgical Action Revert */}
        {agentFeed.length > 0 && (
          <div className="space-y-2">
            {agentFeed.slice(0, 4).map((batch, index) => (
              <div
                key={batch.id}
                className="rounded-xl border border-[#22C55E]/30 bg-[#0D1710] p-3 text-white shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-[#22C55E]">
                      {batch.summary}
                    </p>
                    <p className="mt-0.5 text-[10px] text-gray-400">
                      {batch.actionRecords.length} action
                      {batch.actionRecords.length > 1 ? 's' : ''} ·{' '}
                      {new Date(batch.timestamp).toLocaleTimeString()}
                    </p>
                  </div>

                  {index === 0 && (
                    <button
                      type="button"
                      disabled={pastLength === 0}
                      onClick={() => dispatch(undoTimeline())}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-semibold text-white transition hover:bg-white/20 disabled:opacity-40"
                    >
                      <Undo2 className="h-3 w-3 text-[#22C55E]" />
                      Undo Batch
                    </button>
                  )}
                </div>

                <div className="mt-2.5 space-y-1.5">
                  {batch.actionRecords.map((rec) => (
                    <div
                      key={rec.id}
                      className={`flex items-center justify-between gap-2 rounded-lg border px-2 py-1 text-[10px] ${
                        rec.reverted
                          ? 'border-white/5 bg-white/5 text-gray-500 line-through'
                          : rec.skippedLocked
                            ? 'border-amber-400/30 bg-amber-500/10 text-amber-200'
                            : 'border-[#22C55E]/20 bg-[#152019] text-[#22C55E]'
                      }`}
                    >
                      <span className="truncate font-semibold">
                        {describeActionTarget(rec.action, sceneIndexById)}
                      </span>

                      {rec.skippedLocked ? (
                        <span className="inline-flex shrink-0 items-center gap-1 text-[9px] text-amber-300">
                          <Lock className="h-2.5 w-2.5" />
                          Skipped (Locked)
                        </span>
                      ) : rec.reverted ? (
                        <span className="shrink-0 text-[9px] text-gray-400">
                          Reverted
                        </span>
                      ) : rec.inversePatch ? (
                        <button
                          type="button"
                          onClick={() =>
                            dispatch(
                              revertAgentAction({
                                batchId: batch.id,
                                actionRecordId: rec.id,
                              }),
                            )
                          }
                          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[9px] font-semibold text-white hover:bg-white/20"
                        >
                          <RotateCcw className="h-2.5 w-2.5 text-[#22C55E]" />
                          Revert
                        </button>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {agentError && (
          <div className="rounded-xl border border-[#EF4444]/40 bg-red-50 px-3 py-2 text-[11px] text-[#EF4444]">
            {agentError}
          </div>
        )}
      </div>

      {/* Bottom Macros + Chat Prompt Input */}
      <div className="space-y-2.5 border-t border-[#E6EBE8] pt-3">
        <div>
          <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
            1-Click Agent Macros
          </p>
          <div className="flex items-center gap-2 overflow-x-auto pb-1.5">
            {AGENT_MACROS.map((macro) => {
              const isRunning = isThinking && runningMacroId === macro.id;
              return (
                <button
                  key={macro.id}
                  type="button"
                  disabled={isThinking}
                  onClick={() =>
                    void executeAgentRequest({
                      macroId: macro.id,
                      instructionText: macro.instruction,
                    })
                  }
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border bg-[#152019] px-3 py-1.5 text-xs font-medium text-white transition disabled:cursor-not-allowed disabled:opacity-60 ${
                    isRunning
                      ? 'animate-pulse border-emerald-400 ring-2 ring-[#22C55E]/40'
                      : 'border-emerald-500/20 hover:border-emerald-400'
                  }`}
                >
                  {isRunning && (
                    <span className="h-2 w-2 rounded-full bg-[#22C55E] animate-ping" />
                  )}
                  <span>{macro.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-2">
          <textarea
            rows={2}
            value={instruction}
            onChange={(e) => setInstruction(e.target.value)}
            placeholder='e.g. "Punch-in zoom on Scene 3 at 1.5s" or "Apply NEON_GLOW captions"'
            className="w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-3 py-2 text-xs text-[#111827] placeholder-gray-400 focus:border-[#22C55E] focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={isThinking || !instruction.trim()}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0F1712] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#1C2A21] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {isThinking && !runningMacroId ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#22C55E]" />
                Applying Agent Plan...
              </>
            ) : (
              <>
                <Send className="h-3.5 w-3.5 text-[#22C55E]" />
                Apply AI Edit
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
