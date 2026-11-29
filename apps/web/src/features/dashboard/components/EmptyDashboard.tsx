import { motion } from 'framer-motion';
import { Clapperboard, Plus, Sparkles, Train } from 'lucide-react';
import { useAppDispatch } from '@/app/store';
import {
  setActiveProjectId,
  setActiveView,
  setScriptDraftPreset,
} from '@/features/projects/projectsSlice';

const DEMO_TRAINS_SCRIPT = `1853 mein jab Bharat ki pehli passenger train Mumbai se Thane chali, toh kisi ne nahi socha tha ki yeh desh ki dhadkan ban jayegi.
Bhaap ke engine se shuru hua yeh safar aaj Vande Bharat jaisi high-speed trains tak pahunch chuka hai.
Har roz 2 crore se zyada log in patriyon par apne sapno ki manzil tak safar karte hain.
Yeh sirf loha aur patari nahi, balki poore Hindustan ko jodne wali kahani hai.`;

export function EmptyDashboard() {
  const dispatch = useAppDispatch();

  const handleBlankProject = () => {
    dispatch(setScriptDraftPreset(null));
    dispatch(setActiveProjectId(null));
    dispatch(setActiveView('scripts'));
  };

  const handleDemoProject = () => {
    dispatch(
      setScriptDraftPreset({
        title: 'History of Indian Railways (Demo)',
        rawScript: DEMO_TRAINS_SCRIPT,
        stylePreset: 'cinematic_history',
        aspectRatio: '9:16',
        voiceId: 'hi-IN-MadhurNeural',
      }),
    );
    dispatch(setActiveProjectId(null));
    dispatch(setActiveView('scripts'));
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="rounded-2xl border border-[#E6EBE8] bg-white p-8 shadow-sm"
    >
      <div className="mx-auto max-w-2xl text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0D1710] text-[#22C55E] shadow-lg">
          <Clapperboard className="h-7 w-7" />
        </div>

        <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#DCEADF] px-3 py-1 text-[11px] font-semibold text-[#15803D]">
          Zero-Cost AI Video Automation
        </span>

        <h2 className="mt-3 text-2xl font-semibold tracking-tight text-[#111827]">
          Create Your First Viral Video in Minutes
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[#6B7280]">
          Paste any Hindi, Hinglish, or English script. StudioFlow writes storyboard prompts, synthesizes Edge-TTS voiceovers, generates Flux visuals, and renders 1080p MP4s automatically.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={handleBlankProject}
            className="inline-flex items-center gap-2 rounded-full border border-[#E6EBE8] bg-[#F5F7F6] px-5 py-2.5 text-sm font-semibold text-[#111827] transition hover:bg-[#DCEADF] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E]"
          >
            <Plus className="h-4 w-4 text-[#15803D]" />
            Create Blank Project
          </button>

          <button
            type="button"
            onClick={handleDemoProject}
            className="inline-flex items-center gap-2 rounded-full bg-[#0F1712] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1C2A21] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E]"
          >
            <Sparkles className="h-4 w-4 text-[#22C55E]" />
            Load Demo Project (History of Trains)
          </button>
        </div>

        <div className="mt-7 grid grid-cols-1 gap-3 text-left sm:grid-cols-3">
          <div className="rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] p-3.5">
            <p className="text-xs font-semibold text-[#111827]">1. Script → Scenes</p>
            <p className="mt-1 text-[11px] text-[#6B7280]">
              Auto-splits narration into 3–6s retention hooks.
            </p>
          </div>
          <div className="rounded-xl border border-[#C8DEC9] bg-[#DCEADF]/60 p-3.5">
            <p className="flex items-center gap-1 text-xs font-semibold text-[#15803D]">
              <Train className="h-3.5 w-3.5" />
              2. Timeline + AI Copilot
            </p>
            <p className="mt-1 text-[11px] text-[#111827]/80">
              Preview live at 60fps &amp; run 1-click Agent Macros.
            </p>
          </div>
          <div className="rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] p-3.5">
            <p className="text-xs font-semibold text-[#111827]">3. 1080p MP4 &amp; Publish</p>
            <p className="mt-1 text-[11px] text-[#6B7280]">
              Export with word-highlighted captions &amp; auto-ducking BGM.
            </p>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
