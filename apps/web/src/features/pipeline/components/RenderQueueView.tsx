import { Clapperboard, Play, Sparkles } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/store';
import { JobProgressPanel } from '@/features/jobs/components/JobProgressPanel';
import {
  useGetProjectsQuery,
  useRenderProjectMutation,
} from '@/features/projects/projectsApi';
import { setActiveProjectId } from '@/features/projects/projectsSlice';

export function RenderQueueView() {
  const dispatch = useAppDispatch();
  const { data: projects = [] } = useGetProjectsQuery();
  const [renderProject, { isLoading: isQueuing }] = useRenderProjectMutation();
  const liveProgressByJobId = useAppSelector((state) => state.jobs.liveProgressByJobId);

  const renderReadyProjects = projects.filter(
    (p) => p.status === 'REVIEW' || p.status === 'RENDERING' || p.status === 'DONE',
  );
  const activeCount = Object.values(liveProgressByJobId).filter(
    (j) => j.status === 'QUEUED' || j.status === 'ACTIVE',
  ).length;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-12 gap-5">
        <div
          className="col-span-12 rounded-2xl border border-white/10 bg-[#0D1710] p-5 text-white md:col-span-4"
          style={{
            backgroundImage:
              'radial-gradient(circle at 100% 0%, rgba(34, 197, 94, 0.2), transparent 55%)',
          }}
        >
          <p className="text-xs font-medium text-gray-400">Active Queue Jobs</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight">{activeCount}</p>
          <p className="mt-2 text-xs text-[#22C55E]">
            BullMQ + Socket.io live stream
          </p>
        </div>

        <div className="col-span-12 rounded-2xl border border-[#E6EBE8] bg-white p-5 md:col-span-4">
          <p className="text-xs font-medium text-[#6B7280]">Ready for Render</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-[#111827]">
            {projects.filter((p) => p.status === 'REVIEW').length}
          </p>
          <p className="mt-2 text-xs text-[#15803D]">Audio + Visuals verified</p>
        </div>

        <div className="col-span-12 rounded-2xl border border-[#C8DEC9] bg-[#DCEADF] p-5 md:col-span-4">
          <p className="text-xs font-medium text-[#15803D]">Completed Exports</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-[#111827]">
            {projects.filter((p) => p.status === 'DONE').length}
          </p>
          <p className="mt-2 text-xs text-[#15803D]">1080p H.264 MP4 ready</p>
        </div>
      </div>

      <JobProgressPanel />

      <div className="rounded-2xl border border-[#E6EBE8] bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#111827]">
              Render-Ready &amp; Exported Projects
            </h2>
            <p className="text-xs text-[#6B7280]">
              Trigger 1080p MP4 renders directly or open in Scene Studio
            </p>
          </div>
        </div>

        {renderReadyProjects.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#E6EBE8] bg-[#F5F7F6] p-8 text-center text-xs text-[#6B7280]">
            No projects in REVIEW, RENDERING, or DONE state yet. Generate audio &amp; visuals first.
          </div>
        ) : (
          <div className="space-y-2.5">
            {renderReadyProjects.map((proj) => (
              <div
                key={proj.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E6EBE8] bg-[#F5F7F6]/60 px-4 py-3"
              >
                <div>
                  <p className="text-sm font-semibold text-[#111827]">{proj.title}</p>
                  <p className="text-xs text-[#6B7280]">
                    {proj.aspectRatio} · {proj.stylePreset} · Status:{' '}
                    <span className="font-semibold text-[#15803D]">{proj.status}</span>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => dispatch(setActiveProjectId(proj.id))}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#E6EBE8] bg-white px-3.5 py-1.5 text-xs font-medium text-[#111827] hover:bg-[#DCEADF]"
                  >
                    <Clapperboard className="h-3.5 w-3.5 text-[#15803D]" />
                    Open Studio
                  </button>

                  {proj.status === 'REVIEW' && (
                    <button
                      type="button"
                      disabled={isQueuing}
                      onClick={() => void renderProject(proj.id)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#0F1712] px-4 py-1.5 text-xs font-medium text-white hover:bg-[#1C2A21] disabled:opacity-50"
                    >
                      <Play className="h-3.5 w-3.5 text-[#22C55E]" />
                      Render MP4
                    </button>
                  )}

                  {proj.status === 'DONE' && proj.finalVideoUrl && (
                    <a
                      href={proj.finalVideoUrl}
                      download
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#22C55E] px-4 py-1.5 text-xs font-semibold text-[#0C140F] hover:bg-emerald-400"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Download MP4
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
