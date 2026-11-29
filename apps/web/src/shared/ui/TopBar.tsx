import { AlertCircle, Bell, Check, Loader2, Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/store';
import { useSaveProjectTimelineMutation } from '@/features/projects/projectsApi';
import {
  StudioView,
  setActiveProjectId,
  setActiveView,
  setCommandPaletteOpen,
} from '@/features/projects/projectsSlice';
import { setSaveStatus } from '@/features/timeline/timelineSlice';

const VIEW_TITLES: Record<StudioView, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Dashboard',
    subtitle: 'Monitor AI production throughput, render health & publishing velocity',
  },
  scripts: {
    title: 'Projects & Scripts',
    subtitle: 'Craft viral hooks and analyze scripts into editable storyboards',
  },
  studio: {
    title: 'Scene Studio',
    subtitle: 'Fine-tune voiceovers, visuals, camera motion & render 1080p MP4',
  },
  workspace: {
    title: 'Scene Studio',
    subtitle: 'Fine-tune voiceovers, visuals, camera motion & render 1080p MP4',
  },
  queue: {
    title: 'Render Queue',
    subtitle: 'Real-time BullMQ pipeline jobs and worker telemetry',
  },
  publish: {
    title: 'Auto-Publish',
    subtitle: 'Distribute & schedule finished reels across connected social channels',
  },
  batches: {
    title: 'Batch Series Factory',
    subtitle: 'Queue multi-episode series with sequential Docker rendering & cadence scheduling',
  },
  vault: {
    title: 'Brand & Characters Vault',
    subtitle: 'Lock recurring characters, watermarks, voices, and caption themes',
  },
  settings: {
    title: 'Settings',
    subtitle: 'Manage OAuth social connections and workspace encryption',
  },
};

export function TopBar() {
  const dispatch = useAppDispatch();
  const activeView = useAppSelector((state) => state.projects.activeView);
  const activeProjectId = useAppSelector((state) => state.projects.activeProjectId);
  const eventLog = useAppSelector((state) => state.jobs.eventLog);
  const saveStatus = useAppSelector((state) => state.timeline.saveStatus);
  const presentTimeline = useAppSelector((state) => state.timeline.present);
  const [saveTimeline] = useSaveProjectTimelineMutation();
  const [notifOpen, setNotifOpen] = useState(false);

  const meta = VIEW_TITLES[activeView] ?? VIEW_TITLES.dashboard;
  const unreadCount = eventLog.length;
  const isInStudioProject =
    Boolean(activeProjectId) &&
    Boolean(presentTimeline) &&
    (activeView === 'studio' || activeView === 'workspace');

  const handleCreateNew = () => {
    dispatch(setActiveProjectId(null));
    dispatch(setActiveView('scripts'));
  };

  const handleRetrySave = () => {
    if (!activeProjectId || !presentTimeline) return;
    dispatch(setSaveStatus({ status: 'saving' }));
    void saveTimeline({ id: activeProjectId, timeline: presentTimeline })
      .unwrap()
      .then(() => dispatch(setSaveStatus({ status: 'saved' })))
      .catch((err) =>
        dispatch(
          setSaveStatus({
            status: 'error',
            errorMessage: err instanceof Error ? err.message : 'Save failed',
          }),
        ),
      );
  };

  return (
    <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E6EBE8] bg-[#F5F7F6] px-6 py-4 lg:px-8">
      <div className="flex flex-wrap items-center gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-gray-900">
            {meta.title}
          </h1>
          <p className="mt-0.5 text-xs text-[#6B7280]">{meta.subtitle}</p>
        </div>

        {/* Auto-Save Status Indicator when inside a project */}
        {isInStudioProject && (
          <div aria-live="polite" className="ml-2">
            {saveStatus === 'saving' ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E6EBE8] bg-white px-3 py-1 text-[11px] font-medium text-[#6B7280]">
                <Loader2 className="h-3 w-3 animate-spin" />
                Saving...
              </span>
            ) : saveStatus === 'error' ? (
              <button
                type="button"
                onClick={handleRetrySave}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#EF4444]/40 bg-red-50 px-3 py-1 text-[11px] font-semibold text-[#EF4444] transition hover:bg-red-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#EF4444]"
              >
                <AlertCircle className="h-3 w-3" />
                Save failed — Retry
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C8DEC9] bg-[#DCEADF] px-3 py-1 text-[11px] font-semibold text-[#15803D]">
                <Check className="h-3 w-3 text-[#22C55E]" />
                All changes saved
              </span>
            )}
          </div>
        )}
      </div>

      <div className="relative flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => dispatch(setCommandPaletteOpen(true))}
          aria-label="Open command palette"
          className="hidden items-center gap-2 rounded-full border border-[#E6EBE8] bg-white px-3.5 py-2 text-xs font-medium text-[#6B7280] shadow-sm transition hover:border-gray-300 hover:text-[#111827] sm:inline-flex focus:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E]"
        >
          <Search className="h-3.5 w-3.5" />
          <span>Commands</span>
          <kbd className="rounded bg-[#F5F7F6] px-1.5 py-0.5 text-[10px] font-semibold text-[#111827]">
            ⌘K
          </kbd>
        </button>

        <button
          type="button"
          onClick={() => setNotifOpen((prev) => !prev)}
          aria-label="Pipeline notifications"
          className="relative flex h-10 w-10 items-center justify-center rounded-full border border-[#E6EBE8] bg-white text-[#111827] shadow-sm transition hover:border-gray-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E]"
        >
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#22C55E]" />
          )}
        </button>

        {notifOpen && (
          <div className="absolute right-0 top-12 z-40 w-80 rounded-2xl border border-[#E6EBE8] bg-white p-4 shadow-xl">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-gray-900">
                Recent Pipeline Events
              </span>
              <span className="rounded-full bg-[#DCEADF] px-2 py-0.5 text-[10px] font-semibold text-[#15803D]">
                {unreadCount} events
              </span>
            </div>
            {eventLog.length === 0 ? (
              <p className="py-3 text-xs text-[#6B7280]">
                No live socket events yet. Run an analysis or render job to monitor activity.
              </p>
            ) : (
              <div className="max-h-56 space-y-2 overflow-y-auto">
                {eventLog.slice(0, 6).map((evt, idx) => (
                  <div
                    key={`${evt.jobId}-${evt.progress}-${idx}`}
                    className="rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] p-2.5 text-[11px]"
                  >
                    <div className="flex items-center justify-between font-semibold text-gray-900">
                      <span>{evt.jobType}</span>
                      <span
                        className={
                          evt.status === 'FAILED'
                            ? 'text-[#EF4444]'
                            : 'text-[#15803D]'
                        }
                      >
                        {evt.status} · {evt.progress}%
                      </span>
                    </div>
                    {evt.message && (
                      <p className="mt-0.5 truncate text-[#6B7280]">{evt.message}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={handleCreateNew}
          className="inline-flex items-center gap-2 rounded-full bg-[#0F1712] px-5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-[#1C2A21] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E]"
        >
          <Plus className="h-4 w-4 text-[#22C55E]" />
          New Video Project
        </button>
      </div>
    </header>
  );
}
