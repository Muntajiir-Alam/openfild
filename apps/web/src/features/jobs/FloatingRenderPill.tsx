import {
  JobFailedPayload,
  JobProgressPayload,
  SOCKET_EVENTS,
} from '@studio/shared-types';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, ExternalLink, Loader2, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/store';
import { receiveJobFailed, receiveJobProgress } from '@/features/jobs/jobsSlice';
import { useGetProjectsQuery } from '@/features/projects/projectsApi';
import {
  setActiveProjectId,
  setStudioSectionFocus,
} from '@/features/projects/projectsSlice';
import { getSocketClient } from '@/shared/realtime/socketClient';

interface CompletionToast {
  projectId: string;
  projectTitle: string;
  finalVideoUrl: string | null;
}

export function FloatingRenderPill() {
  const dispatch = useAppDispatch();
  const { data: projects = [], refetch } = useGetProjectsQuery();
  const liveProgressByJobId = useAppSelector((state) => state.jobs.liveProgressByJobId);

  const startedAtByJobRef = useRef<Record<string, number>>({});
  const notifiedJobsRef = useRef<Set<string>>(new Set());
  const [completionToast, setCompletionToast] = useState<CompletionToast | null>(null);

  const projectTitleById = useMemo(
    () => new Map(projects.map((p) => [p.id, p.title])),
    [projects],
  );

  // Join socket rooms for any project currently rendering so background updates always arrive
  useEffect(() => {
    const socket = getSocketClient();
    const renderingProjects = projects.filter((p) => p.status === 'RENDERING');
    if (renderingProjects.length === 0) return;

    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'default'
    ) {
      void Notification.requestPermission().catch(() => {});
    }

    for (const proj of renderingProjects) {
      socket.emit(SOCKET_EVENTS.JOIN_PROJECT, proj.id);
    }
  }, [projects]);

  // Global listener for RENDER job events regardless of which page is open
  useEffect(() => {
    const socket = getSocketClient();

    const handleJobProgress = (payload: JobProgressPayload) => {
      if (payload.jobType !== 'RENDER') return;

      if (!startedAtByJobRef.current[payload.jobId]) {
        startedAtByJobRef.current[payload.jobId] = Date.now();
      }
      dispatch(receiveJobProgress(payload));

      if (payload.status === 'COMPLETED' || payload.progress >= 100) {
        if (!notifiedJobsRef.current.has(payload.jobId)) {
          notifiedJobsRef.current.add(payload.jobId);
          const title = projectTitleById.get(payload.projectId) ?? 'Video Project';
          setCompletionToast({
            projectId: payload.projectId,
            projectTitle: title,
            finalVideoUrl: payload.finalVideoUrl ?? null,
          });
          void refetch();

          if (
            typeof document !== 'undefined' &&
            document.hidden &&
            typeof window !== 'undefined' &&
            'Notification' in window &&
            Notification.permission === 'granted'
          ) {
            new Notification('Video Render Complete — StudioFlow', {
              body: `"${title}" 1080p MP4 is ready to preview & publish.`,
            });
          }
        }
      }
    };

    const handleJobFailed = (payload: JobFailedPayload) => {
      if (payload.jobType !== 'RENDER') return;
      dispatch(receiveJobFailed(payload));
      void refetch();
    };

    socket.on(SOCKET_EVENTS.JOB_PROGRESS, handleJobProgress);
    socket.on(SOCKET_EVENTS.JOB_FAILED, handleJobFailed);
    return () => {
      socket.off(SOCKET_EVENTS.JOB_PROGRESS, handleJobProgress);
      socket.off(SOCKET_EVENTS.JOB_FAILED, handleJobFailed);
    };
  }, [dispatch, projectTitleById, refetch]);

  const activeRenderJob = useMemo(() => {
    const candidates = Object.values(liveProgressByJobId).filter(
      (j) => j.jobType === 'RENDER' && (j.status === 'QUEUED' || j.status === 'ACTIVE'),
    );
    if (candidates.length > 0) {
      candidates.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
      return candidates[0]!;
    }
    const renderingProject = projects.find((p) => p.status === 'RENDERING');
    if (renderingProject) {
      return {
        jobId: `proj_${renderingProject.id}`,
        queueJobId: null,
        projectId: renderingProject.id,
        sceneId: null,
        jobType: 'RENDER' as const,
        status: 'ACTIVE' as const,
        progress: 12,
        timestamp: renderingProject.updatedAt,
      };
    }
    return null;
  }, [liveProgressByJobId, projects]);

  const activeTitle = activeRenderJob
    ? projectTitleById.get(activeRenderJob.projectId) ?? 'Video Project'
    : '';

  const etaLabel = useMemo(() => {
    if (!activeRenderJob) return '';
    const pct = Math.max(1, activeRenderJob.progress);
    if (pct >= 99) return 'Finalizing...';
    const startedAt =
      startedAtByJobRef.current[activeRenderJob.jobId] ?? Date.now() - 3000;
    const elapsedSec = Math.max(1, (Date.now() - startedAt) / 1000);
    const estRemaining = Math.max(2, Math.round((elapsedSec / pct) * (100 - pct)));
    return `~${estRemaining}s ETA`;
  }, [activeRenderJob]);

  return (
    <div className="pointer-events-none fixed bottom-6 right-6 z-40 flex flex-col items-end gap-3">
      <AnimatePresence>
        {activeRenderJob && (
          <motion.button
            key={activeRenderJob.jobId}
            type="button"
            initial={{ opacity: 0, y: 16, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.95 }}
            onClick={() => dispatch(setActiveProjectId(activeRenderJob.projectId))}
            aria-label={`Rendering ${activeTitle}: ${activeRenderJob.progress}%`}
            className="pointer-events-auto flex items-center gap-3 rounded-full border border-emerald-500/30 bg-[#0C140F] px-4 py-2.5 text-white shadow-xl transition hover:border-[#22C55E] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E]"
          >
            <span className="relative flex h-6 w-6 items-center justify-center">
              <Loader2 className="h-5 w-5 animate-spin text-[#22C55E]" />
            </span>
            <div className="text-left">
              <p className="max-w-[160px] truncate text-xs font-semibold text-white">
                Rendering: {activeTitle}
              </p>
              <p className="font-mono text-[10px] text-[#22C55E]">
                {activeRenderJob.progress}% · {etaLabel}
              </p>
            </div>
          </motion.button>
        )}

        {completionToast && (
          <motion.div
            key={`toast_${completionToast.projectId}`}
            initial={{ opacity: 0, y: 18, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.95 }}
            role="status"
            aria-live="polite"
            className="pointer-events-auto flex w-80 items-start gap-3 rounded-2xl border border-[#22C55E]/40 bg-[#0C140F] p-4 text-white shadow-2xl"
          >
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#22C55E]" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-white">Render Complete (100%)</p>
              <p className="mt-0.5 truncate text-[11px] text-gray-300">
                {completionToast.projectTitle} MP4 is ready!
              </p>
              <button
                type="button"
                onClick={() => {
                  dispatch(setActiveProjectId(completionToast.projectId));
                  dispatch(setStudioSectionFocus('publish'));
                  setCompletionToast(null);
                }}
                className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-[#22C55E] px-3 py-1 text-[11px] font-semibold text-[#0C140F] transition hover:bg-emerald-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                Preview &amp; Publish
                <ExternalLink className="h-3 w-3" />
              </button>
            </div>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => setCompletionToast(null)}
              className="rounded-full p-1 text-gray-400 hover:bg-white/10 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
