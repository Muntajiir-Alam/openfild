import { AspectRatio, CrawledVideoCandidate } from '@studio/shared-types';
import {
  Check,
  Film,
  Globe,
  Loader2,
  Search,
  Sparkles,
  Video,
  X,
} from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { useAppDispatch } from '@/app/store';
import {
  useCrawlSceneVideoMutation,
  useLazyCrawlVideosQuery,
} from '@/features/scenes/scenesApi';
import { pushToast } from '@/shared/ui/toastSlice';

interface VideoCrawlerModalProps {
  open: boolean;
  sceneId: string;
  projectId: string;
  aspectRatio: AspectRatio;
  initialQuery: string;
  onClose: () => void;
}

export function VideoCrawlerModal({
  open,
  sceneId,
  projectId,
  aspectRatio,
  initialQuery,
  onClose,
}: VideoCrawlerModalProps) {
  const dispatch = useAppDispatch();
  const [query, setQuery] = useState(initialQuery);
  const [durationSec, setDurationSec] = useState(5);
  const [attachingId, setAttachingId] = useState<string | null>(null);

  const [triggerSearch, { data: candidates = [], isFetching }] =
    useLazyCrawlVideosQuery();
  const [crawlSceneVideo, { isLoading: isAttaching }] =
    useCrawlSceneVideoMutation();

  useEffect(() => {
    if (!open) return;
    const clean = initialQuery.trim().split(/\s+/).slice(0, 5).join(' ') || 'cinematic nature';
    setQuery(clean);
    void triggerSearch({ q: clean, aspectRatio });
  }, [open, initialQuery, aspectRatio, triggerSearch]);

  if (!open) return null;

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    void triggerSearch({ q: query.trim(), aspectRatio });
  };

  const handleUseCrawledVideo = async (candidate: CrawledVideoCandidate) => {
    setAttachingId(candidate.id);
    try {
      await crawlSceneVideo({
        sceneId,
        projectId,
        query: candidate.title,
        videoUrl: candidate.videoUrl,
        mode: 'crawl',
        durationSec,
      }).unwrap();
      dispatch(
        pushToast({
          title: 'Video clip attached to scene',
          message: `Downloaded & normalized MP4 from ${candidate.source}.`,
          variant: 'success',
        }),
      );
      onClose();
    } catch {
      dispatch(
        pushToast({
          title: 'Could not download selected clip',
          message: 'Try another clip or generate a local Opuscar Animated MP4.',
          variant: 'error',
        }),
      );
    } finally {
      setAttachingId(null);
    }
  };

  const handleGenerateLocalMotionMp4 = async () => {
    setAttachingId('__motion_mp4__');
    try {
      await crawlSceneVideo({
        sceneId,
        projectId,
        query: query.trim() || initialQuery,
        mode: 'motion_mp4',
        durationSec,
      }).unwrap();
      dispatch(
        pushToast({
          title: 'Animated MP4 clip generated',
          message: `${durationSec}s Lemo-Opuscar motion MP4 applied cleanly.`,
          variant: 'success',
        }),
      );
      onClose();
    } catch {
      dispatch(
        pushToast({
          title: 'Video generation failed',
          message: 'Check FFmpeg availability in the API/worker container.',
          variant: 'error',
        }),
      );
    } finally {
      setAttachingId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[75] flex items-center justify-center bg-[#0B120D]/80 p-4 backdrop-blur-sm">
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-[#E6EBE8] bg-white shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6EBE8] px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0D1710] text-[#22C55E]">
              <Globe className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-[#111827]">
                Free Stock Video Crawler &amp; MP4 Generator
              </h2>
              <p className="text-xs text-[#6B7280]">
                Crawl free stock footage (Pexels, Wikimedia, Archive) or generate a ₹0 animated MP4 clip locally.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Search + Local Motion MP4 Bar */}
        <div className="border-b border-[#E6EBE8] bg-[#F5F7F6] px-6 py-4 space-y-3">
          <form onSubmit={handleSearch} className="flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search footage (e.g., cyberpunk neon city, ocean sunset)..."
                className="w-full rounded-full border border-[#E6EBE8] bg-white py-2 pl-9 pr-4 text-xs text-[#111827] focus:border-[#22C55E] focus:outline-none"
              />
            </div>

            <select
              value={durationSec}
              onChange={(e) => setDurationSec(Number(e.target.value))}
              aria-label="Clip duration"
              className="rounded-full border border-[#E6EBE8] bg-white px-3 py-2 text-xs font-medium text-[#111827]"
            >
              <option value={4}>4s clip</option>
              <option value={5}>5s clip</option>
              <option value={7}>7s clip</option>
              <option value={10}>10s clip</option>
            </select>

            <button
              type="submit"
              disabled={isFetching}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0F1712] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1C2A21] disabled:opacity-50"
            >
              {isFetching ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#22C55E]" />
              ) : (
                <Search className="h-3.5 w-3.5 text-[#22C55E]" />
              )}
              Crawl Videos
            </button>

            <button
              type="button"
              disabled={isAttaching}
              onClick={() => void handleGenerateLocalMotionMp4()}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#22C55E] px-4 py-2 text-xs font-semibold text-[#0C140F] hover:bg-emerald-400 disabled:opacity-50"
            >
              {attachingId === '__motion_mp4__' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              Generate Animated MP4 (₹0 Local)
            </button>
          </form>
        </div>

        {/* Results */}
        <div className="flex-1 overflow-y-auto p-6">
          {isFetching ? (
            <div className="flex flex-col items-center justify-center gap-2 py-14 text-xs text-[#6B7280]">
              <Loader2 className="h-6 w-6 animate-spin text-[#22C55E]" />
              <span>Crawling stock video sources for &quot;{query}&quot;...</span>
            </div>
          ) : candidates.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#E6EBE8] bg-[#F5F7F6] p-10 text-center">
              <Video className="mx-auto h-8 w-8 text-[#15803D]" />
              <p className="mt-2 text-sm font-semibold text-[#111827]">
                No remote stock videos found for &quot;{query}&quot;
              </p>
              <p className="mt-1 text-xs text-[#6B7280]">
                Try broader English keywords or click{' '}
                <strong>Generate Animated MP4 (₹0 Local)</strong> above to synthesize a smooth animated video clip instantly.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {candidates.map((item) => {
                const isThisBusy = attachingId === item.id && isAttaching;
                return (
                  <div
                    key={item.id}
                    className="flex flex-col overflow-hidden rounded-2xl border border-[#E6EBE8] bg-white shadow-sm"
                  >
                    <div className="relative aspect-video bg-[#0D1710]">
                      <video
                        src={item.videoUrl}
                        poster={item.previewImageUrl ?? undefined}
                        controls
                        muted
                        playsInline
                        preload="metadata"
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-[#0D1710]/85 px-2.5 py-0.5 text-[10px] font-semibold uppercase text-[#22C55E] backdrop-blur-sm">
                        <Film className="h-2.5 w-2.5" />
                        {item.source}
                      </span>
                      {item.durationSec && (
                        <span className="absolute right-2 top-2 rounded-full bg-black/75 px-2 py-0.5 font-mono text-[10px] text-white">
                          {item.durationSec}s
                        </span>
                      )}
                    </div>

                    <div className="flex flex-1 flex-col justify-between gap-2 p-3">
                      <p className="line-clamp-2 text-xs font-semibold text-[#111827]">
                        {item.title}
                      </p>
                      <button
                        type="button"
                        disabled={isAttaching}
                        onClick={() => void handleUseCrawledVideo(item)}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[#0F1712] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1C2A21] disabled:opacity-50"
                      >
                        {isThisBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#22C55E]" />
                        ) : (
                          <Check className="h-3.5 w-3.5 text-[#22C55E]" />
                        )}
                        {isThisBusy ? 'Downloading MP4...' : 'Use Video in Scene'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
