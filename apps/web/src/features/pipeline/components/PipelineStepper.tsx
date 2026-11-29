import { ProjectStatus } from '@studio/shared-types';
import { motion } from 'framer-motion';
import { Check } from 'lucide-react';

export type StepperStageId = 'script' | 'scenes' | 'assets' | 'timeline' | 'publish';

interface PipelineStepperProps {
  projectStatus: ProjectStatus;
  scenesCount: number;
  allAssetsReady: boolean;
  onSelectStep: (step: StepperStageId) => void;
}

const STEPS: Array<{ id: StepperStageId; num: number; label: string }> = [
  { id: 'script', num: 1, label: 'Script' },
  { id: 'scenes', num: 2, label: 'Scenes' },
  { id: 'assets', num: 3, label: 'Audio & Visuals' },
  { id: 'timeline', num: 4, label: 'Timeline' },
  { id: 'publish', num: 5, label: 'Publish' },
];

export function PipelineStepper({
  projectStatus,
  scenesCount,
  allAssetsReady,
  onSelectStep,
}: PipelineStepperProps) {
  let activeIdx = 1;
  if (projectStatus === 'DONE') {
    activeIdx = 4;
  } else if (projectStatus === 'RENDERING' || projectStatus === 'REVIEW' || allAssetsReady) {
    activeIdx = 3;
  } else if (scenesCount > 0) {
    activeIdx = 2;
  } else if (projectStatus === 'ANALYZING') {
    activeIdx = 1;
  }

  return (
    <nav
      aria-label="Video production pipeline steps"
      className="rounded-2xl border border-[#E6EBE8] bg-white px-4 py-3 shadow-sm"
    >
      <ol className="flex flex-wrap items-center justify-between gap-2">
        {STEPS.map((step, idx) => {
          const isCompleted =
            idx < activeIdx || (step.id === 'publish' && projectStatus === 'DONE');
          const isActive = idx === activeIdx && !(step.id === 'publish' && projectStatus === 'DONE');
          const isUnlocked =
            step.id === 'script' ||
            (step.id === 'scenes' && scenesCount > 0) ||
            (step.id === 'assets' && scenesCount > 0) ||
            (step.id === 'timeline' && scenesCount > 0) ||
            (step.id === 'publish' && projectStatus === 'DONE');

          return (
            <li key={step.id} className="flex flex-1 items-center gap-2 min-w-[115px]">
              <motion.button
                whileTap={isUnlocked ? { scale: 0.98 } : undefined}
                type="button"
                disabled={!isUnlocked}
                aria-current={isActive ? 'step' : undefined}
                onClick={() => isUnlocked && onSelectStep(step.id)}
                className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E] ${
                  isActive
                    ? 'bg-[#0F1712] text-white shadow-sm'
                    : isCompleted
                      ? 'bg-[#DCEADF] text-[#15803D] hover:bg-[#cde0d1]'
                      : isUnlocked
                        ? 'bg-[#F5F7F6] text-[#111827] hover:bg-[#E6EBE8]'
                        : 'cursor-not-allowed bg-[#F5F7F6]/60 text-gray-400'
                }`}
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                    isCompleted
                      ? 'bg-[#22C55E] text-[#0C140F]'
                      : isActive
                        ? 'bg-[#22C55E] text-[#0C140F]'
                        : 'bg-white text-gray-500'
                  }`}
                >
                  {isCompleted ? <Check className="h-3 w-3 stroke-[3]" /> : step.num}
                </span>
                <span className="truncate">
                  {step.num}. {step.label}
                </span>
              </motion.button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
