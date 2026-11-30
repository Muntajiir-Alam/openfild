import { ReactNode } from 'react';
import { Clapperboard, Layers, Sparkles } from 'lucide-react';
import { AuthScreenMode } from './authSlice';

interface AuthShellProps {
  mode: AuthScreenMode;
  onSwitchMode: (mode: AuthScreenMode) => void;
  title: string;
  subtitle: string;
  children: ReactNode;
}

const HIGHLIGHTS = [
  {
    icon: Sparkles,
    title: 'One-Click Full Auto Pipeline',
    description: 'Script analysis, voiceovers, visuals & 1080p MP4 render in sequence.',
  },
  {
    icon: Clapperboard,
    title: 'Visual Ingredients & Timeline',
    description: 'Surgical manual overrides alongside an AI Agent Timeline Copilot.',
  },
  {
    icon: Layers,
    title: 'Batch Factory & Auto-Publish',
    description: 'Schedule multi-episode series across YouTube, Instagram & Facebook.',
  },
];

export function AuthShell({
  mode,
  onSwitchMode,
  title,
  subtitle,
  children,
}: AuthShellProps) {
  return (
    <div className="flex min-h-screen flex-col bg-[#0B120D] lg:flex-row">
      {/* Left Brand / Bento Showcase Panel */}
      <div
        className="flex flex-col justify-between px-6 py-8 text-white lg:w-[46%] lg:px-12 lg:py-12"
        style={{
          backgroundImage:
            'radial-gradient(circle at 12% 10%, rgba(34, 197, 94, 0.16), transparent 55%), radial-gradient(circle at 85% 90%, rgba(21, 128, 61, 0.14), transparent 50%)',
        }}
      >
        <div>
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center gap-0.5 rounded-xl bg-[#152019] p-2 ring-1 ring-white/10">
              <span className="h-3.5 w-1 rounded-full bg-[#22C55E]" />
              <span className="h-5 w-1 rounded-full bg-[#22C55E]" />
              <span className="h-3 w-1 rounded-full bg-emerald-300" />
            </span>
            <div>
              <span className="block text-lg font-bold tracking-tight text-white">
                StudioFlow
              </span>
              <span className="block text-xs font-medium text-gray-400">
                Openfild AI Video Automation
              </span>
            </div>
          </div>

          <div className="mt-10 max-w-md">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#22C55E]/30 bg-[#152019] px-3 py-1 text-[11px] font-semibold text-[#22C55E]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E]" />
              Creator Studio Workspace
            </span>
            <h1 className="mt-4 text-3xl font-bold tracking-tight text-white lg:text-4xl">
              Turn raw scripts into viral reels on autopilot.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-gray-400">
              Sign in to manage your Brand &amp; Character Vault, edit Remotion timelines,
              and monitor live BullMQ render jobs.
            </p>
          </div>
        </div>

        <div className="mt-8 hidden space-y-3 lg:block">
          {HIGHLIGHTS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="flex items-start gap-3 rounded-2xl border border-white/10 bg-[#121C16]/90 p-4"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#22C55E]/15 text-[#22C55E]">
                  <Icon className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-white">{item.title}</p>
                  <p className="mt-0.5 text-xs text-gray-400">{item.description}</p>
                </div>
              </div>
            );
          })}
        </div>

        <p className="mt-8 hidden text-xs text-gray-500 lg:block">
          Openfild Studio · Zero-Cost Media Engine
        </p>
      </div>

      {/* Right Workspace Form Surface */}
      <div className="flex flex-1 items-center justify-center p-4 lg:p-6">
        <div className="flex w-full max-w-lg flex-col rounded-3xl bg-[#F5F7F6] p-6 shadow-2xl sm:p-10">
          {/* Pill Switcher */}
          <div className="mb-8 inline-grid grid-cols-2 rounded-2xl border border-[#E6EBE8] bg-white p-1">
            <button
              type="button"
              onClick={() => onSwitchMode('login')}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                mode === 'login'
                  ? 'bg-[#0C140F] text-white shadow-sm'
                  : 'text-[#6B7280] hover:text-[#111827]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => onSwitchMode('register')}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                mode === 'register'
                  ? 'bg-[#0C140F] text-white shadow-sm'
                  : 'text-[#6B7280] hover:text-[#111827]'
              }`}
            >
              Create Account
            </button>
          </div>

          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-gray-900">{title}</h2>
            <p className="mt-1 text-sm text-[#6B7280]">{subtitle}</p>
          </div>

          <div className="mt-6">{children}</div>
        </div>
      </div>
    </div>
  );
}
