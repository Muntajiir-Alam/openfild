import {
  AnalyticsRange,
  ProjectDTO,
} from '@studio/shared-types';
import {
  Activity,
  CheckCircle2,
  Clapperboard,
  Copy,
  Cpu,
  ExternalLink,
  Eye,
  Film,
  Image as ImageIcon,
  Loader2,
  Mic,
  MoreHorizontal,
  Play,
  Radio,
  RefreshCw,
  Smartphone,
  Sparkles,
  Trash2,
  TrendingUp,
  Tv,
  Youtube,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/store';
import {
  useDeleteProjectMutation,
  useDuplicateProjectMutation,
  useGetProjectsQuery,
  useRenderProjectMutation,
} from '@/features/projects/projectsApi';
import {
  setActiveProjectId,
  setActiveView,
} from '@/features/projects/projectsSlice';
import { getSocketClient } from '@/shared/realtime/socketClient';
import { ConfirmModal } from '@/shared/ui/ConfirmModal';
import { pushToast } from '@/shared/ui/toastSlice';
import {
  useGetAnalyticsOverviewQuery,
  useTriggerAnalyticsSyncMutation,
} from '../analyticsApi';
import { EmptyDashboard } from './EmptyDashboard';

const STYLE_TAG_META: Record<string, { label: string; badgeClass: string }> = {
  '2d_anime': {
    label: '2D Anime',
    badgeClass: 'bg-[#FEF3C7] text-[#92400E]',
  },
  cinematic_history: {
    label: 'History',
    badgeClass: 'bg-[#FEF3C7] text-[#92400E]',
  },
  dark_documentary: {
    label: 'Dark Doc',
    badgeClass: 'bg-[#DCEADF] text-[#15803D]',
  },
  minimalist_stickman: {
    label: 'Stickman',
    badgeClass: 'bg-[#FEF3C7] text-[#92400E]',
  },
  '3d_pixar': {
    label: '3D Pixar',
    badgeClass: 'bg-[#DCEADF] text-[#15803D]',
  },
};

const STATUS_PILL_STYLE: Record<ProjectDTO['status'], string> = {
  DRAFT: 'bg-gray-100 text-gray-700',
  ANALYZING: 'bg-[#FEF3C7] text-[#92400E]',
  GENERATING: 'bg-emerald-50 text-[#15803D]',
  REVIEW: 'bg-[#DCEADF] text-[#15803D]',
  RENDERING: 'bg-[#FEF3C7] text-[#92400E]',
  DONE: 'bg-[#22C55E]/15 text-[#15803D]',
};

type StatusFilter = 'all' | 'platforms' | 'workers';

function formatCompactNumber(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return String(value);
}

function formatRelativeSync(iso: string | null): string {
  if (!iso) return 'Not synced yet';
  const diffMs = Math.max(0, Date.now() - new Date(iso).getTime());
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return 'Last synced just now';
  if (mins < 60) return `Last synced ${mins} min${mins === 1 ? '' : 's'} ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `Last synced ${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `Last synced ${days}d ago`;
}

export function DashboardBento() {
  const dispatch = useAppDispatch();
  const searchQuery = useAppSelector((state) => state.projects.searchQuery);

  const [range, setRange] = useState<AnalyticsRange>('7d');
  const [hoveredBarIdx, setHoveredBarIdx] = useState<number | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [openMenuProjectId, setOpenMenuProjectId] = useState<string | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const { data: projects = [], isLoading: isLoadingProjects } = useGetProjectsQuery();
  const {
    data: overview,
    isLoading: isLoadingOverview,
    isFetching: isFetchingOverview,
    refetch: refetchOverview,
  } = useGetAnalyticsOverviewQuery(range);
  const [triggerSync, { isLoading: isSyncing }] = useTriggerAnalyticsSyncMutation();
  const [deleteProject] = useDeleteProjectMutation();
  const [duplicateProject] = useDuplicateProjectMutation();
  const [renderProject] = useRenderProjectMutation();
  const [pendingDeleteProject, setPendingDeleteProject] = useState<{
    id: string;
    title: string;
  } | null>(null);

  const kpis = overview?.kpis ?? {
    totalVideosRendered: projects.filter((p) => p.status === 'DONE').length,
    videosTrendPct: 0,
    pipelineSuccessRate: 100,
    failedJobsCount: 0,
    totalViews: 0,
    scheduledUploadsCount: 0,
  };

  const pipelineSummary = overview?.pipelineSummary ?? {
    totalScenes: 0,
    audioReadyCount: 0,
    visualsReadyCount: 0,
  };

  const activityBars = useMemo(() => {
    const raw = overview?.activityChart ?? [];
    if (raw.length === 0) return [];
    const maxMetric = Math.max(
      1,
      ...raw.map((pt) => (pt.videosRendered > 0 ? pt.videosRendered : pt.totalViews)),
    );
    return raw.map((pt, idx) => {
      const valueForHeight =
        pt.videosRendered > 0 ? pt.videosRendered : pt.totalViews;
      const pct =
        valueForHeight === 0
          ? 16
          : Math.min(100, Math.max(24, Math.round((valueForHeight / maxMetric) * 100)));
      return {
        ...pt,
        pct,
        isPeak: valueForHeight > 0 && valueForHeight === maxMetric && maxMetric > 0,
        isLast: idx === raw.length - 1,
      };
    });
  }, [overview?.activityChart]);

  const recentRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = overview?.recentProjects ?? [];
    if (!q) return list;
    return list.filter((p) => p.title.toLowerCase().includes(q));
  }, [overview?.recentProjects, searchQuery]);

  const socketConnected = getSocketClient().connected;

  const statusRows = useMemo(() => {
    const platformList = overview?.connectedPlatforms ?? [];
    const connectedMap = new Map(platformList.map((p) => [p.platform, p]));
    const queue = overview?.queueHealth ?? { active: 0, waiting: 0, failed: 0 };

    const platformItems = [
      {
        id: 'YOUTUBE',
        kind: 'platforms' as const,
        name: 'YouTube Shorts & Video',
        detail:
          connectedMap.get('YOUTUBE')?.accountName ?? 'OAuth ready to link',
        online: Boolean(connectedMap.get('YOUTUBE')?.isConnected),
      },
      {
        id: 'INSTAGRAM',
        kind: 'platforms' as const,
        name: 'Instagram Reels',
        detail:
          connectedMap.get('INSTAGRAM')?.accountName ?? 'Meta Graph v21.0',
        online: Boolean(connectedMap.get('INSTAGRAM')?.isConnected),
      },
      {
        id: 'FACEBOOK',
        kind: 'platforms' as const,
        name: 'Facebook Reels',
        detail:
          connectedMap.get('FACEBOOK')?.accountName ?? 'Page Reel Publisher',
        online: Boolean(connectedMap.get('FACEBOOK')?.isConnected),
      },
    ];

    const workerItems = [
      {
        id: 'WORKER_QUEUE',
        kind: 'workers' as const,
        name: 'BullMQ Pipeline Queues',
        detail: `${queue.active} active · ${queue.waiting} waiting · ${queue.failed} failed`,
        online: queue.failed === 0,
      },
      {
        id: 'WORKER_RENDER',
        kind: 'workers' as const,
        name: 'Remotion & FFmpeg Worker',
        detail: '1080p Render + renderStill Ready',
        online: true,
      },
      {
        id: 'SOCKET_LIVE',
        kind: 'workers' as const,
        name: 'Realtime Telemetry',
        detail: socketConnected ? 'Socket.io stream online' : 'Reconnecting stream...',
        online: socketConnected,
      },
    ];

    const merged = [...platformItems, ...workerItems];
    if (statusFilter === 'all') return merged.slice(0, 5);
    return merged.filter((item) => item.kind === statusFilter);
  }, [overview?.connectedPlatforms, overview?.queueHealth, statusFilter, socketConnected]);

  const handleManualSync = async () => {
    setSyncNotice(null);
    try {
      const res = await triggerSync().unwrap();
      setSyncNotice(res.message);
      setTimeout(() => {
        void refetchOverview();
      }, 1500);
    } catch (err) {
      const msg =
        err && typeof err === 'object' && 'data' in err
          ? ((err as { data?: { error?: { message?: string } } }).data?.error
              ?.message ?? 'Sync rate-limited')
          : 'Sync failed';
      setSyncNotice(msg);
    }
  };

  if (!isLoadingProjects && !isLoadingOverview && projects.length === 0) {
    return <EmptyDashboard />;
  }

  const topStyle = overview?.stylePerformance?.[0] ?? null;

  return (
    <div className="space-y-5">
      {/* Compact Live Sync & Top Style Insight Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E6EBE8] bg-white px-3 py-1 text-[11px] font-medium text-[#6B7280]">
            <Activity className="h-3.5 w-3.5 text-[#22C55E]" />
            {formatRelativeSync(overview?.lastSyncedAt ?? null)}
          </span>
          {topStyle && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCEADF] px-3 py-1 text-[11px] font-semibold text-[#15803D]">
              <TrendingUp className="h-3.5 w-3.5" />
              Top Style:{' '}
              {STYLE_TAG_META[topStyle.stylePreset]?.label ?? topStyle.stylePreset} (
              {topStyle.videoCount} video{topStyle.videoCount === 1 ? '' : 's'} · avg{' '}
              {formatCompactNumber(topStyle.avgViews)} views)
            </span>
          )}
          {syncNotice && (
            <span className="rounded-full border border-[#E6EBE8] bg-white px-3 py-1 text-[11px] font-medium text-[#111827]">
              {syncNotice}
            </span>
          )}
        </div>

        <button
          type="button"
          disabled={isSyncing || isFetchingOverview}
          onClick={() => void handleManualSync()}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#E6EBE8] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#111827] shadow-sm transition hover:bg-[#DCEADF] disabled:opacity-50"
        >
          {isSyncing ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#22C55E]" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5 text-[#15803D]" />
          )}
          Sync Stats
        </button>
      </div>

      {/* Row 1: 3 Equal KPI Cards */}
      <div className="grid grid-cols-12 gap-5">
        {/* Card 1: Dark Hero KPI Card */}
        <div
          className="col-span-12 rounded-2xl border border-white/10 bg-[#0D1710] p-5 text-white shadow-sm md:col-span-4"
          style={{
            backgroundImage:
              'radial-gradient(circle at 100% 0%, rgba(34, 197, 94, 0.22), transparent 55%)',
          }}
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-gray-400">Videos Rendered</p>
              <p className="mt-2 text-3xl font-semibold tracking-tight text-white">
                {kpis.totalVideosRendered} Videos
              </p>
              <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#22C55E]">
                <Sparkles className="h-3.5 w-3.5" />
                {kpis.videosTrendPct >= 0
                  ? `+${kpis.videosTrendPct}%`
                  : `${kpis.videosTrendPct}%`}{' '}
                vs previous {range}
              </p>
            </div>
            <div className="flex h-12 items-end gap-1">
              {[35, 55, 42, 75, 62, 95].map((h, i) => (
                <span
                  key={i}
                  className={`w-1.5 rounded-full ${
                    i >= 4 ? 'bg-[#22C55E]' : 'bg-[#22C55E]/40'
                  }`}
                  style={{ height: `${h}%` }}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Card 2: Pipeline Success Rate Card */}
        <div className="col-span-12 rounded-2xl border border-[#E6EBE8] bg-white p-5 shadow-sm md:col-span-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-[#6B7280]">
                Pipeline Success Rate
              </p>
              <p className="mt-2 text-3xl font-semibold tracking-tight text-[#111827]">
                {kpis.pipelineSuccessRate}%
              </p>
              <p className="mt-2 text-xs font-medium text-[#6B7280]">
                {kpis.failedJobsCount === 0 ? (
                  <span className="text-[#15803D]">Zero failed queue jobs</span>
                ) : (
                  <span className="text-[#EF4444]">
                    {kpis.failedJobsCount} failed job
                    {kpis.failedJobsCount > 1 ? 's' : ''}
                  </span>
                )}
              </p>
            </div>
            <div className="flex h-12 items-end gap-1">
              {[
                72,
                85,
                kpis.failedJobsCount > 0 ? 45 : 90,
                88,
                96,
                100,
              ].map((h, i) => (
                <span
                  key={i}
                  className={`w-1.5 rounded-full ${
                    i === 2 && kpis.failedJobsCount > 0
                      ? 'bg-[#EF4444]'
                      : 'bg-[#22C55E]'
                  }`}
                  style={{ height: `${h}%` }}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Card 3: Total Views & Scheduled Uploads Card */}
        <div className="col-span-12 rounded-2xl border border-[#E6EBE8] bg-white p-5 shadow-sm md:col-span-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-[#6B7280]">
                Total Cross-Platform Views
              </p>
              <p className="mt-2 text-3xl font-semibold tracking-tight text-[#111827]">
                {formatCompactNumber(kpis.totalViews)} Views
              </p>
              <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#15803D]">
                <Eye className="h-3.5 w-3.5" />
                {kpis.scheduledUploadsCount} scheduled upload
                {kpis.scheduledUploadsCount === 1 ? '' : 's'} queued
              </p>
            </div>
            <div className="flex h-12 items-end gap-1">
              {[30, 46, 58, 52, 78, 92].map((h, i) => (
                <span
                  key={i}
                  className={`w-1.5 rounded-full ${
                    i === 5 ? 'bg-[#22C55E]' : 'bg-[#DCEADF]'
                  }`}
                  style={{ height: `${h}%` }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Row 2: 8-col Production Activity Chart + 4-col Soft Sage Pipeline Summary */}
      <div className="grid grid-cols-12 gap-5">
        {/* Left 8-col White Card */}
        <div className="col-span-12 rounded-2xl border border-[#E6EBE8] bg-white p-6 shadow-sm lg:col-span-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#111827]">
                Production &amp; Views Activity
              </h2>
              <p className="text-xs text-[#6B7280]">
                Rendered videos &amp; synced platform reach over your selected window
              </p>
            </div>

            <select
              value={range}
              onChange={(e) => setRange(e.target.value as AnalyticsRange)}
              aria-label="Activity timeframe"
              className="cursor-pointer rounded-full bg-[#0F1712] px-4 py-1.5 text-xs font-medium text-white focus:outline-none"
            >
              <option value="7d">7 Days ▾</option>
              <option value="30d">30 Days ▾</option>
              <option value="90d">90 Days ▾</option>
            </select>
          </div>

          <div
            className="relative flex h-48 items-end justify-between gap-2 pt-8"
            onMouseLeave={() => setHoveredBarIdx(null)}
          >
            {activityBars.map((bar, idx) => {
              const isHovered = hoveredBarIdx === idx;
              return (
                <div
                  key={bar.date}
                  onMouseEnter={() => setHoveredBarIdx(idx)}
                  className="relative flex h-full flex-1 cursor-pointer flex-col items-center justify-end gap-2"
                >
                  {isHovered && (
                    <div className="absolute -top-2 z-10 whitespace-nowrap rounded-lg bg-[#0D1710] px-2.5 py-1 text-[11px] font-semibold text-white shadow-lg">
                      {bar.label}: {bar.videosRendered} render
                      {bar.videosRendered === 1 ? '' : 's'} ·{' '}
                      {formatCompactNumber(bar.totalViews)} views
                    </div>
                  )}
                  <div className="flex w-full max-w-[38px] flex-1 items-end">
                    <div
                      className={`w-full rounded-t-xl transition-all duration-300 ${
                        isHovered || bar.isPeak
                          ? 'bg-[#22C55E]'
                          : 'bg-[#DCEADF] hover:bg-[#22C55E]/70'
                      }`}
                      style={{ height: `${bar.pct}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-medium text-[#6B7280]">
                    {bar.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right 4-col Soft Sage Card */}
        <div className="col-span-12 flex flex-col justify-between rounded-2xl border border-[#C8DEC9] bg-[#DCEADF] p-6 shadow-sm lg:col-span-4">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#15803D]">
                Pipeline Summary
              </span>
              <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] font-semibold text-[#15803D]">
                All Projects
              </span>
            </div>

            <p className="mt-3 text-3xl font-semibold tracking-tight text-[#111827]">
              {pipelineSummary.totalScenes} Scenes
            </p>
            <p className="mt-1 truncate text-xs text-[#15803D]/80">
              Studio-wide storyboard &amp; asset readiness
            </p>
          </div>

          <div className="mt-5 space-y-3">
            <div className="flex items-center justify-between rounded-xl bg-white/85 px-3.5 py-3 shadow-sm">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#DCEADF] text-[#15803D]">
                  <Mic className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-[#111827]">Audio Ready</p>
                  <p className="text-[11px] text-[#6B7280]">Edge-TTS + timestamps</p>
                </div>
              </div>
              <span className="text-sm font-bold text-[#111827]">
                {pipelineSummary.audioReadyCount}/{pipelineSummary.totalScenes}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-white/85 px-3.5 py-3 shadow-sm">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FEF3C7] text-[#92400E]">
                  <ImageIcon className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-[#111827]">Visuals Ready</p>
                  <p className="text-[11px] text-[#6B7280]">Pollinations Flux/Turbo</p>
                </div>
              </div>
              <span className="text-sm font-bold text-[#111827]">
                {pipelineSummary.visualsReadyCount}/{pipelineSummary.totalScenes}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Row 3: 8-col Recent Video Projects Table + 4-col Dark Connected Platforms / Worker Card */}
      <div className="grid grid-cols-12 gap-5">
        {/* Left 8-col White Table Card */}
        <div className="col-span-12 rounded-2xl border border-[#E6EBE8] bg-white p-6 shadow-sm lg:col-span-8">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[#111827]">
                Recent Video Projects
              </h2>
              <p className="text-xs text-[#6B7280]">
                Live scene count, render progress &amp; synced views across your latest videos
              </p>
            </div>
            <button
              type="button"
              onClick={() => dispatch(setActiveView('scripts'))}
              className="rounded-full border border-[#E6EBE8] bg-[#F5F7F6] px-3.5 py-1.5 text-xs font-medium text-[#111827] transition hover:bg-[#DCEADF]"
            >
              + New Script
            </button>
          </div>

          {isLoadingOverview && recentRows.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#6B7280]">
              Loading studio analytics...
            </p>
          ) : recentRows.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#E6EBE8] bg-[#F5F7F6] p-8 text-center">
              <Film className="mx-auto h-7 w-7 text-[#6B7280]" />
              <p className="mt-2 text-sm font-medium text-[#111827]">
                No projects match your filter
              </p>
              <p className="mt-1 text-xs text-[#6B7280]">
                Create your first AI short or documentary using &quot;+ New Video Project&quot;.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E6EBE8] text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                    <th className="pb-3 pr-3">Project Title</th>
                    <th className="pb-3 pr-3">Scenes / Format</th>
                    <th className="pb-3 pr-3">Progress</th>
                    <th className="pb-3 pr-3">Style Preset</th>
                    <th className="pb-3 pr-3">Views</th>
                    <th className="pb-3 pr-3">Status</th>
                    <th className="pb-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6EBE8]">
                  {recentRows.map((project) => {
                    const styleMeta = STYLE_TAG_META[project.stylePreset] ?? {
                      label: project.stylePreset,
                      badgeClass: 'bg-[#FEF3C7] text-[#92400E]',
                    };
                    const statusStyle =
                      STATUS_PILL_STYLE[project.status] ?? 'bg-gray-100 text-gray-700';

                    return (
                      <tr
                        key={project.id}
                        className="group transition hover:bg-[#F5F7F6]/80"
                      >
                        <td className="py-3.5 pr-3">
                          <button
                            type="button"
                            onClick={() => dispatch(setActiveProjectId(project.id))}
                            className="flex items-center gap-2.5 text-left"
                          >
                            {project.thumbnailUrl ? (
                              <img
                                src={project.thumbnailUrl}
                                alt={project.title}
                                className="h-8 w-8 shrink-0 rounded-xl border border-[#E6EBE8] object-cover"
                              />
                            ) : (
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0D1710] text-[#22C55E]">
                                {project.aspectRatio === '9:16' ? (
                                  <Smartphone className="h-4 w-4" />
                                ) : (
                                  <Tv className="h-4 w-4" />
                                )}
                              </span>
                            )}
                            <span className="max-w-[170px] truncate font-semibold text-[#111827] group-hover:text-[#15803D]">
                              {project.title}
                            </span>
                          </button>
                        </td>

                        <td className="py-3.5 pr-3 text-[#6B7280]">
                          {project.sceneCount} scenes · {project.aspectRatio}
                        </td>

                        <td className="py-3.5 pr-3">
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 w-14 overflow-hidden rounded-full bg-[#E6EBE8]">
                              <div
                                className="h-full rounded-full bg-[#22C55E]"
                                style={{ width: `${project.progressPct}%` }}
                              />
                            </div>
                            <span className="font-mono text-[11px] font-semibold text-[#111827]">
                              {project.progressPct}%
                            </span>
                          </div>
                        </td>

                        <td className="py-3.5 pr-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${styleMeta.badgeClass}`}
                          >
                            {styleMeta.label}
                          </span>
                        </td>

                        <td className="py-3.5 pr-3 font-mono text-[11px] font-semibold text-[#111827]">
                          {formatCompactNumber(project.totalViews)}
                        </td>

                        <td className="py-3.5 pr-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusStyle}`}
                          >
                            {project.status}
                          </span>
                        </td>

                        <td className="relative py-3.5 text-right">
                          <button
                            type="button"
                            aria-label={`Actions for ${project.title}`}
                            onClick={() =>
                              setOpenMenuProjectId((prev) =>
                                prev === project.id ? null : project.id,
                              )
                            }
                            className="rounded-lg p-1.5 text-[#6B7280] transition hover:bg-[#E6EBE8] hover:text-[#111827]"
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </button>

                          {openMenuProjectId === project.id && (
                            <div className="absolute right-0 top-10 z-30 w-44 rounded-xl border border-[#E6EBE8] bg-white p-1.5 text-left shadow-xl">
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuProjectId(null);
                                  dispatch(setActiveProjectId(project.id));
                                }}
                                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-[#111827] hover:bg-[#F5F7F6]"
                              >
                                <Clapperboard className="h-3.5 w-3.5 text-[#15803D]" />
                                Open in Studio
                              </button>

                              {project.status === 'REVIEW' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuProjectId(null);
                                    void renderProject(project.id);
                                  }}
                                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-[#111827] hover:bg-[#F5F7F6]"
                                >
                                  <Play className="h-3.5 w-3.5 text-[#22C55E]" />
                                  Render MP4
                                </button>
                              )}

                              {project.finalVideoUrl && (
                                <a
                                  href={project.finalVideoUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  onClick={() => setOpenMenuProjectId(null)}
                                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-[#111827] hover:bg-[#F5F7F6]"
                                >
                                  <ExternalLink className="h-3.5 w-3.5 text-[#15803D]" />
                                  Open Rendered MP4
                                </a>
                              )}

                              <button
                                type="button"
                                onClick={async () => {
                                  setOpenMenuProjectId(null);
                                  const copy = await duplicateProject(project.id).unwrap();
                                  dispatch(
                                    pushToast({
                                      title: 'Project duplicated',
                                      message: copy.project.title,
                                      variant: 'success',
                                    }),
                                  );
                                }}
                                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-[#111827] hover:bg-[#F5F7F6]"
                              >
                                <Copy className="h-3.5 w-3.5 text-[#15803D]" />
                                Duplicate
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuProjectId(null);
                                  setPendingDeleteProject({
                                    id: project.id,
                                    title: project.title,
                                  });
                                }}
                                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-[#EF4444] hover:bg-red-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Delete
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right 4-col Dark Card: Connected Platforms & Live Worker Status */}
        <div
          className="col-span-12 flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0D1710] p-6 text-white shadow-sm lg:col-span-4"
          style={{
            backgroundImage:
              'radial-gradient(circle at 100% 100%, rgba(34, 197, 94, 0.14), transparent 55%)',
          }}
        >
          <div>
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Channels &amp; Workers
                </h2>
                <p className="text-[11px] text-gray-400">
                  BullMQ queue health &amp; OAuth status
                </p>
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                aria-label="Filter status list"
                className="cursor-pointer rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-[#111827] focus:outline-none"
              >
                <option value="all">All ▾</option>
                <option value="platforms">Platforms ▾</option>
                <option value="workers">Workers ▾</option>
              </select>
            </div>

            <div className="space-y-2.5">
              {statusRows.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between rounded-xl border border-white/10 bg-[#121C16] px-3.5 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/5 text-[#22C55E]">
                      {item.id === 'YOUTUBE' ? (
                        <Youtube className="h-3.5 w-3.5" />
                      ) : item.id === 'SOCKET_LIVE' ? (
                        <Radio className="h-3.5 w-3.5" />
                      ) : item.kind === 'workers' ? (
                        <Cpu className="h-3.5 w-3.5" />
                      ) : (
                        <Activity className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-white">
                        {item.name}
                      </p>
                      <p className="truncate text-[10px] text-gray-400">{item.detail}</p>
                    </div>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 text-[10px] font-semibold ${
                      item.online ? 'text-[#22C55E]' : 'text-gray-400'
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        item.online
                          ? 'bg-[#22C55E] shadow-[0_0_8px_rgba(34,197,94,0.8)]'
                          : 'bg-gray-500'
                      }`}
                    />
                    {item.online ? 'Online' : 'Standby'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => dispatch(setActiveView('settings'))}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-full border border-white/15 bg-white/5 py-2 text-xs font-medium text-white transition hover:bg-white/10"
          >
            <CheckCircle2 className="h-3.5 w-3.5 text-[#22C55E]" />
            Manage Channel Connections
          </button>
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

