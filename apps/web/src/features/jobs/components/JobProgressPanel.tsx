import { Activity } from 'lucide-react';
import { useAppSelector } from '@/app/store';

export function JobProgressPanel() {
  const liveProgressByJobId = useAppSelector((state) => state.jobs.liveProgressByJobId);
  const eventLog = useAppSelector((state) => state.jobs.eventLog);

  const jobs = Object.values(liveProgressByJobId).sort((a, b) =>
    b.timestamp.localeCompare(a.timestamp),
  );

  return (
    <div className="rounded-2xl border border-[#E6EBE8] bg-white p-5 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#DCEADF] text-[#15803D]">
            <Activity className="h-4 w-4" />
          </span>
          <h3 className="text-sm font-semibold text-[#111827]">
            Live Worker Queue Progress
          </h3>
        </div>
        <span className="rounded-full bg-[#F5F7F6] px-2.5 py-0.5 text-xs font-medium text-[#6B7280]">
          {jobs.length} tracked jobs
        </span>
      </div>

      {jobs.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[#E6EBE8] bg-[#F5F7F6] p-4 text-xs text-[#6B7280]">
          Waiting for worker job events...
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {jobs.slice(0, 8).map((job) => {
            const barColor =
              job.status === 'FAILED'
                ? 'bg-[#EF4444]'
                : job.status === 'COMPLETED'
                  ? 'bg-[#22C55E]'
                  : 'bg-[#15803D]';

            return (
              <div
                key={job.jobId}
                className="rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] p-3.5"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#111827]">
                    {job.jobType}
                    {job.sceneId ? ` · Scene ${job.sceneId.slice(-4)}` : ''}
                  </span>
                  <span
                    className={`font-mono text-[11px] font-semibold ${
                      job.status === 'FAILED'
                        ? 'text-[#EF4444]'
                        : job.status === 'COMPLETED'
                          ? 'text-[#15803D]'
                          : 'text-[#6B7280]'
                    }`}
                  >
                    {job.status} ({job.progress}%)
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                    style={{ width: `${job.progress}%` }}
                  />
                </div>
                {job.message && (
                  <p className="mt-1.5 truncate text-[11px] text-[#6B7280]">{job.message}</p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {eventLog.length > 0 && (
        <div className="mt-4 border-t border-[#E6EBE8] pt-3">
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
            Recent Socket Events
          </p>
          <div className="max-h-28 space-y-1 overflow-y-auto font-mono text-[11px] text-[#6B7280]">
            {eventLog.slice(0, 10).map((evt, index) => (
              <div key={`${evt.jobId}-${evt.progress}-${index}`} className="truncate">
                [{new Date(evt.timestamp).toLocaleTimeString()}] {evt.jobType} → {evt.status}{' '}
                {evt.progress}% {evt.message ? `— ${evt.message}` : ''}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
