import { AnimatePresence, motion } from 'framer-motion';
import {
  Clapperboard,
  Eye,
  Film,
  ImageIcon,
  Layers,
  LayoutDashboard,
  ListChecks,
  Mic,
  Plus,
  Search,
  Send,
  Settings,
  Sparkles,
  Video,
  Zap,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/store';
import {
  useAgentEditProjectMutation,
  useAnalyzeProjectMutation,
  useGenerateProjectAudioMutation,
  useGenerateProjectVisualsMutation,
  useGetProjectsQuery,
  useRenderProjectMutation,
} from '@/features/projects/projectsApi';
import {
  setActiveProjectId,
  setActiveView,
  setCommandPaletteOpen,
  toggleCommandPalette,
  toggleSafeZoneVisible,
} from '@/features/projects/projectsSlice';
import { applyAgentActions } from '@/features/timeline/timelineSlice';

interface PaletteAction {
  id: string;
  group: 'Navigation' | 'Active Project' | 'Projects';
  label: string;
  hint?: string;
  icon: typeof LayoutDashboard;
  run: () => unknown;
}

export function CommandPalette() {
  const dispatch = useAppDispatch();
  const isOpen = useAppSelector((state) => state.projects.isCommandPaletteOpen);
  const activeProjectId = useAppSelector((state) => state.projects.activeProjectId);
  const presentTimeline = useAppSelector((state) => state.timeline.present);

  const { data: projects = [] } = useGetProjectsQuery();
  const [analyzeProject] = useAnalyzeProjectMutation();
  const [generateAudio] = useGenerateProjectAudioMutation();
  const [generateVisuals] = useGenerateProjectVisualsMutation();
  const [renderProject] = useRenderProjectMutation();
  const [agentEdit] = useAgentEditProjectMutation();

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        dispatch(toggleCommandPalette());
      } else if (e.key === 'Escape' && isOpen) {
        e.preventDefault();
        dispatch(setCommandPaletteOpen(false));
      }
    };
    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, [dispatch, isOpen]);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isOpen]);

  const activeProject = projects.find((p) => p.id === activeProjectId) ?? null;

  const actions = useMemo<PaletteAction[]>(() => {
    const list: PaletteAction[] = [
      {
        id: 'nav-dashboard',
        group: 'Navigation',
        label: 'Go to Dashboard',
        hint: 'Overview & KPIs',
        icon: LayoutDashboard,
        run: () => dispatch(setActiveView('dashboard')),
      },
      {
        id: 'nav-new-project',
        group: 'Navigation',
        label: 'New Video Project',
        hint: 'Script Editor',
        icon: Plus,
        run: () => {
          dispatch(setActiveProjectId(null));
          dispatch(setActiveView('scripts'));
        },
      },
      {
        id: 'nav-queue',
        group: 'Navigation',
        label: 'Open Render Queue',
        hint: 'Live jobs',
        icon: ListChecks,
        run: () => dispatch(setActiveView('queue')),
      },
      {
        id: 'nav-publish',
        group: 'Navigation',
        label: 'Open Auto-Publish',
        hint: 'YouTube / IG / FB',
        icon: Send,
        run: () => dispatch(setActiveView('publish')),
      },
      {
        id: 'nav-batches',
        group: 'Navigation',
        label: 'Open Batch Series Factory',
        hint: 'Multi-episode automation',
        icon: Layers,
        run: () => dispatch(setActiveView('batches')),
      },
      {
        id: 'nav-settings',
        group: 'Navigation',
        label: 'Open Settings / Connected Accounts',
        hint: 'OAuth 2.0',
        icon: Settings,
        run: () => dispatch(setActiveView('settings')),
      },
    ];

    if (activeProject) {
      list.push(
        {
          id: 'proj-analyze',
          group: 'Active Project',
          label: 'Analyze Script',
          hint: activeProject.title,
          icon: Sparkles,
          run: () => {
            void analyzeProject(activeProject.id);
          },
        },
        {
          id: 'proj-audio',
          group: 'Active Project',
          label: 'Generate All Audio',
          hint: 'Edge-TTS',
          icon: Mic,
          run: () => {
            void generateAudio({ projectId: activeProject.id });
          },
        },
        {
          id: 'proj-visuals',
          group: 'Active Project',
          label: 'Generate All Visuals',
          hint: 'Pollinations AI',
          icon: ImageIcon,
          run: () => {
            void generateVisuals({ projectId: activeProject.id });
          },
        },
        {
          id: 'proj-render',
          group: 'Active Project',
          label: 'Render Final MP4',
          hint: '1080p Export',
          icon: Video,
          run: () => {
            void renderProject(activeProject.id);
          },
        },
        {
          id: 'proj-macro-viral',
          group: 'Active Project',
          label: 'Run Macro: Viral Shorts',
          hint: 'Fast pacing + SFX',
          icon: Zap,
          run: async () => {
            if (!presentTimeline) return;
            const res = await agentEdit({
              id: activeProject.id,
              macroId: 'VIRAL_SHORTS',
              instruction: 'Apply Viral Fast-Paced Shorts macro',
              currentTimeline: presentTimeline,
            }).unwrap();
            dispatch(
              applyAgentActions({ summary: res.summary, actions: res.actions }),
            );
          },
        },
        {
          id: 'proj-safe-zone',
          group: 'Active Project',
          label: 'Toggle Safe Zone',
          hint: '9:16 Shorts/Reels overlay',
          icon: Eye,
          run: () => {
            dispatch(setActiveView('studio'));
            dispatch(toggleSafeZoneVisible());
          },
        },
      );
    }

    for (const proj of projects.slice(0, 6)) {
      list.push({
        id: `open-${proj.id}`,
        group: 'Projects',
        label: `Open: ${proj.title}`,
        hint: `${proj.aspectRatio} · ${proj.status}`,
        icon: proj.id === activeProjectId ? Clapperboard : Film,
        run: () => dispatch(setActiveProjectId(proj.id)),
      });
    }

    return list;
  }, [
    activeProject,
    activeProjectId,
    projects,
    presentTimeline,
    dispatch,
    analyzeProject,
    generateAudio,
    generateVisuals,
    renderProject,
    agentEdit,
  ]);

  const filteredActions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (a) =>
        a.label.toLowerCase().includes(q) ||
        a.group.toLowerCase().includes(q) ||
        (a.hint?.toLowerCase().includes(q) ?? false),
    );
  }, [actions, query]);

  const handleExecute = (action: PaletteAction | undefined) => {
    if (!action) return;
    dispatch(setCommandPaletteOpen(false));
    void action.run();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          onClick={() => dispatch(setCommandPaletteOpen(false))}
          className="fixed inset-0 z-50 flex items-start justify-center bg-[#0B120D]/70 px-4 pt-20 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Global Command Palette"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -8 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-white/10 bg-[#0C140F]/95 text-white shadow-2xl backdrop-blur-md"
          >
            {/* Search Input */}
            <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3.5">
              <Search className="h-4 w-4 shrink-0 text-[#22C55E]" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSelectedIndex(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setSelectedIndex((prev) =>
                      Math.min(filteredActions.length - 1, prev + 1),
                    );
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setSelectedIndex((prev) => Math.max(0, prev - 1));
                  } else if (e.key === 'Enter') {
                    e.preventDefault();
                    handleExecute(filteredActions[selectedIndex]);
                  }
                }}
                placeholder="Type a command or search projects..."
                aria-label="Command palette search"
                className="w-full bg-transparent text-sm text-white placeholder-gray-400 focus:outline-none"
              />
              <kbd className="rounded-md border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-gray-400">
                ESC
              </kbd>
            </div>

            {/* Action Results */}
            <div className="max-h-80 overflow-y-auto p-2">
              {filteredActions.length === 0 ? (
                <p className="px-4 py-8 text-center text-xs text-gray-400">
                  No matching commands for &quot;{query}&quot;
                </p>
              ) : (
                filteredActions.map((action, idx) => {
                  const Icon = action.icon;
                  const isSelected = idx === selectedIndex;

                  return (
                    <button
                      key={action.id}
                      type="button"
                      onMouseEnter={() => setSelectedIndex(idx)}
                      onClick={() => handleExecute(action)}
                      className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E] ${
                        isSelected
                          ? 'bg-[#152019] text-white ring-1 ring-[#22C55E]/40'
                          : 'text-gray-300 hover:bg-white/5'
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                            isSelected
                              ? 'bg-[#22C55E]/20 text-[#22C55E]'
                              : 'bg-white/5 text-gray-400'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                        </span>
                        <span className="truncate text-xs font-medium">
                          {action.label}
                        </span>
                      </span>

                      <span className="ml-3 flex shrink-0 items-center gap-2">
                        {action.hint && (
                          <span className="max-w-[140px] truncate text-[10px] text-gray-400">
                            {action.hint}
                          </span>
                        )}
                        <span className="rounded-full bg-white/5 px-2 py-0.5 text-[10px] font-medium text-gray-400">
                          {action.group}
                        </span>
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            {/* Footer Shortcuts Hint */}
            <div className="flex items-center justify-between border-t border-white/10 bg-[#0B120D]/80 px-4 py-2 text-[10px] text-gray-400">
              <span>↑↓ Navigate · ↵ Run</span>
              <span>⌘/Ctrl + K to toggle</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
