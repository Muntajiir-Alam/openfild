import { PROJECT_STATUSES, ProjectStatus } from '@studio/shared-types';
import { CheckCircle2, Circle } from 'lucide-react';

interface PipelineStatusBarProps {
  status: ProjectStatus;
}

export function PipelineStatusBar({ status }: PipelineStatusBarProps) {
  const currentIdx = PROJECT_STATUSES.indexOf(status);

  return (
    <div className="rounded-2xl border border-[#E6EBE8] bg-white px-5 py-3.5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {PROJECT_STATUSES.map((stage, idx) => {
          const isCompleted = idx < currentIdx || status === 'DONE';
          const isCurrent = idx === currentIdx && status !== 'DONE';

          return (
            <div key={stage} className="flex items-center gap-2">
              {isCompleted ? (
                <CheckCircle2 className="h-4 w-4 text-[#22C55E]" />
              ) : (
                <Circle
                  className={`h-4 w-4 ${
                    isCurrent ? 'animate-pulse text-[#15803D]' : 'text-gray-300'
                  }`}
                />
              )}
              <span
                className={`text-xs font-semibold tracking-wide ${
                  isCompleted
                    ? 'text-[#15803D]'
                    : isCurrent
                      ? 'text-[#111827]'
                      : 'text-[#6B7280]'
                }`}
              >
                {stage}
              </span>
              {idx < PROJECT_STATUSES.length - 1 && (
                <span className="hidden text-[#E6EBE8] sm:inline">/</span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
