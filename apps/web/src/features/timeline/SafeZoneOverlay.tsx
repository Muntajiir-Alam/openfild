import { AnimatePresence, motion } from 'framer-motion';
import { Heart, MessageCircle, Music2, Share2 } from 'lucide-react';

interface SafeZoneOverlayProps {
  visible: boolean;
}

export function SafeZoneOverlay({ visible }: SafeZoneOverlayProps) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between overflow-hidden rounded-xl border border-dashed border-[#22C55E]/70"
        >
          {/* Top ~10% Shorts / Reels Header Safe Area */}
          <div className="flex h-[10%] items-center justify-between border-b border-dashed border-white/25 bg-[#0C140F]/45 px-3 text-[9px] font-semibold uppercase tracking-wider text-white/80">
            <span>9:41 · Shorts Header</span>
            <span className="rounded-full bg-[#22C55E]/25 px-1.5 py-0.5 text-[8px] text-[#22C55E]">
              Safe Zone
            </span>
          </div>

          {/* Middle Stage + Right-Side ~16% Lower Half Engagement Column */}
          <div className="relative flex-1">
            <div className="absolute bottom-2 right-1.5 flex w-[16%] flex-col items-center gap-2.5 rounded-xl border border-dashed border-white/20 bg-[#0C140F]/45 py-2.5 text-white/75">
              <div className="flex flex-col items-center gap-0.5">
                <Heart className="h-3.5 w-3.5" />
                <span className="text-[7px]">12K</span>
              </div>
              <div className="flex flex-col items-center gap-0.5">
                <MessageCircle className="h-3.5 w-3.5" />
                <span className="text-[7px]">340</span>
              </div>
              <div className="flex flex-col items-center gap-0.5">
                <Share2 className="h-3.5 w-3.5" />
                <span className="text-[7px]">Share</span>
              </div>
            </div>
          </div>

          {/* Bottom ~20% Username, Caption & Audio Ticker Zone */}
          <div className="flex h-[20%] flex-col justify-end border-t border-dashed border-white/25 bg-[#0C140F]/55 px-3 py-2 text-white/85">
            <p className="text-[9px] font-bold">@studioflow.creator</p>
            <p className="truncate text-[8px] text-white/70">
              Keep primary captions above this line...
            </p>
            <div className="mt-1 flex items-center gap-1 text-[8px] text-[#22C55E]">
              <Music2 className="h-2.5 w-2.5" />
              <span className="truncate">Original Audio · StudioFlow</span>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
