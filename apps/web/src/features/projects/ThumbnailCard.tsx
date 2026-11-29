import { ProjectDTO, SceneDTO } from '@studio/shared-types';
import {
  CheckCircle2,
  ImageIcon,
  Loader2,
  RefreshCw,
  Sparkles,
  Youtube,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useGenerateProjectThumbnailMutation } from './projectsApi';

interface ThumbnailCardProps {
  project: ProjectDTO;
  scenes: SceneDTO[];
  isGeneratingSocket?: boolean;
}

export function ThumbnailCard({
  project,
  scenes,
  isGeneratingSocket = false,
}: ThumbnailCardProps) {
  const [generateThumbnail, { isLoading, error }] =
    useGenerateProjectThumbnailMutation();

  const scenesWithVisuals = useMemo(
    () => scenes.filter((s) => Boolean(s.mediaUrl)),
    [scenes],
  );

  const [selectedSceneId, setSelectedSceneId] = useState<string>(
    scenesWithVisuals[0]?.id ?? '',
  );
  const [headlineText, setHeadlineText] = useState<string>(
    project.thumbnailHeadline ??
      project.suggestedMetadata?.title?.split(/\s+/).slice(0, 4).join(' ').toUpperCase() ??
      project.title.split(/\s+/).slice(0, 4).join(' ').toUpperCase(),
  );
  const [badgeText, setBadgeText] = useState<string>(
    project.thumbnailBadgeText ?? (project.aspectRatio === '9:16' ? 'SHORTS' : 'NEW'),
  );

  useEffect(() => {
    if (!selectedSceneId && scenesWithVisuals[0]) {
      setSelectedSceneId(scenesWithVisuals[0].id);
    }
  }, [scenesWithVisuals, selectedSceneId]);

  useEffect(() => {
    if (project.thumbnailHeadline) {
      setHeadlineText(project.thumbnailHeadline);
    }
    if (project.thumbnailBadgeText !== undefined && project.thumbnailBadgeText !== null) {
      setBadgeText(project.thumbnailBadgeText);
    }
  }, [project.id, project.thumbnailHeadline, project.thumbnailBadgeText]);

  const canGenerate = scenesWithVisuals.length > 0;
  const busy = isLoading || isGeneratingSocket;

  const handleRegenerate = async () => {
    if (!canGenerate) return;
    await generateThumbnail({
      projectId: project.id,
      body: {
        ...(selectedSceneId ? { sceneId: selectedSceneId } : {}),
        ...(headlineText.trim() ? { headlineText: headlineText.trim() } : {}),
        badgeText: badgeText.trim(),
      },
    }).unwrap();
  };

  const errorMessage =
    error && 'data' in error
      ? ((error.data as { error?: { message?: string } })?.error?.message ??
        'Thumbnail generation failed')
      : error
        ? 'Failed to queue thumbnail'
        : null;

  return (
    <div className="rounded-2xl border border-[#E6EBE8] bg-white p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#DCEADF] text-[#15803D]">
            <ImageIcon className="h-4 w-4" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-[#111827]">
                Auto-Thumbnail &amp; Cover Studio
              </h3>
              <span className="rounded-full bg-[#DCEADF] px-2.5 py-0.5 text-[10px] font-semibold text-[#15803D]">
                {project.aspectRatio === '16:9' ? '1280×720 YouTube' : '1080×1920 Cover'}
              </span>
            </div>
            <p className="text-xs text-[#6B7280]">
              Zero-cost Remotion <code>renderStill()</code> high-CTR cover with bold punchline &amp; Brand Kit logo.
            </p>
          </div>
        </div>

        {project.aspectRatio === '16:9' && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E6EBE8] bg-[#F5F7F6] px-3 py-1 text-[11px] font-medium text-[#111827]">
            <Youtube className="h-3.5 w-3.5 text-[#EF4444]" />
            {project.thumbnailUrl
              ? 'Auto-attaches on YouTube publish'
              : 'Generate to auto-attach on YouTube'}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Preview Column */}
        <div className="lg:col-span-5">
          <div
            className={`relative overflow-hidden rounded-2xl border border-[#E6EBE8] bg-[#0C140F] ${
              project.aspectRatio === '16:9' ? 'aspect-video' : 'mx-auto aspect-[9/16] max-h-[340px]'
            }`}
          >
            {project.thumbnailUrl ? (
              <img
                src={project.thumbnailUrl}
                alt={`Generated thumbnail for ${project.title}`}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center">
                <Sparkles className="h-7 w-7 text-[#22C55E]" />
                <p className="mt-2 text-xs font-semibold text-white">
                  {busy
                    ? 'Rendering high-CTR PNG...'
                    : canGenerate
                      ? 'No thumbnail rendered yet'
                      : 'Generate scene visuals first'}
                </p>
                <p className="mt-1 text-[11px] text-gray-400">
                  {canGenerate
                    ? 'Click Generate Thumbnail or render the video to build automatically.'
                    : 'Scene 1 artwork is used as the default hook background.'}
                </p>
              </div>
            )}

            {busy && (
              <div className="absolute inset-0 flex items-center justify-center bg-[#0C140F]/75 backdrop-blur-xs">
                <span className="inline-flex items-center gap-2 rounded-full bg-[#152019] px-4 py-2 text-xs font-semibold text-[#22C55E] ring-1 ring-[#22C55E]/40">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Rendering Still (~2s)...
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Controls Column */}
        <div className="flex flex-col justify-between gap-4 lg:col-span-7">
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                Punchy Headline (3–5 words, uppercase)
              </label>
              <input
                type="text"
                maxLength={80}
                value={headlineText}
                onChange={(e) => setHeadlineText(e.target.value)}
                placeholder="THE UNTOLD RAILWAY SECRET"
                className="w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-3.5 py-2 text-xs font-semibold text-[#111827] placeholder-gray-400 focus:border-[#22C55E] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                  Top-Left Badge Pill (Optional)
                </label>
                <input
                  type="text"
                  maxLength={24}
                  value={badgeText}
                  onChange={(e) => setBadgeText(e.target.value)}
                  placeholder="EP 01 / SHOCKING"
                  className="w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-3.5 py-2 text-xs text-[#111827] placeholder-gray-400 focus:border-[#22C55E] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                  Background Scene Artwork
                </label>
                <select
                  value={selectedSceneId}
                  onChange={(e) => setSelectedSceneId(e.target.value)}
                  disabled={!canGenerate}
                  className="w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-3 py-2 text-xs text-[#111827] focus:border-[#22C55E] focus:bg-white focus:outline-none disabled:opacity-50"
                >
                  {scenesWithVisuals.length === 0 ? (
                    <option value="">No scene visuals ready</option>
                  ) : (
                    scenesWithVisuals.map((scene) => (
                      <option key={scene.id} value={scene.id}>
                        Scene #{scene.orderIndex} —{' '}
                        {scene.narrationText.slice(0, 34)}
                        {scene.narrationText.length > 34 ? '…' : ''}
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>
          </div>

          {errorMessage && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-[#EF4444]">
              {errorMessage}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] p-3">
            <div className="flex items-center gap-2 text-xs text-[#6B7280]">
              {project.thumbnailUrl ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-[#22C55E]" />
                  <span>PNG saved &amp; ready for distribution</span>
                </>
              ) : (
                <span>Rendered via @remotion/renderer renderStill()</span>
              )}
            </div>

            <button
              type="button"
              disabled={!canGenerate || busy}
              onClick={() => void handleRegenerate()}
              className="inline-flex items-center gap-2 rounded-full bg-[#0F1712] px-5 py-2 text-xs font-semibold text-white transition hover:bg-[#1C2A21] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {busy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#22C55E]" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5 text-[#22C55E]" />
              )}
              {project.thumbnailUrl ? 'Regenerate Thumbnail' : 'Generate Thumbnail'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
