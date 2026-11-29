import { ProjectDTO } from '@studio/shared-types';
import { Clapperboard, Send } from 'lucide-react';
import { useState } from 'react';
import { useAppDispatch } from '@/app/store';
import { useGetProjectsQuery } from '@/features/projects/projectsApi';
import { setActiveProjectId } from '@/features/projects/projectsSlice';
import { PlatformConnect } from './PlatformConnect';
import { PublishModal } from './PublishModal';

export function AutoPublishView() {
  const dispatch = useAppDispatch();
  const { data: projects = [] } = useGetProjectsQuery();
  const [selectedForPublish, setSelectedForPublish] = useState<ProjectDTO | null>(null);

  const readyToPublish = projects.filter(
    (p) => p.status === 'DONE' && Boolean(p.finalVideoUrl),
  );

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#E6EBE8] bg-white p-6 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-[#111827]">
                Ready-to-Publish Rendered Videos
              </h2>
              <span className="rounded-full bg-[#22C55E]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#15803D]">
                {readyToPublish.length} Ready
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#6B7280]">
              Select any completed 1080p MP4 to publish immediately or schedule across YouTube, Instagram &amp; Facebook.
            </p>
          </div>
        </div>

        {readyToPublish.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#E6EBE8] bg-[#F5F7F6] p-8 text-center text-xs text-[#6B7280]">
            No rendered MP4 videos yet. Render a project in Scene Studio first to unlock Auto-Publish.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {readyToPublish.map((proj) => (
              <div
                key={proj.id}
                className="flex flex-col justify-between rounded-2xl border border-[#E6EBE8] bg-[#F5F7F6] p-4"
              >
                <div>
                  {proj.thumbnailUrl && (
                    <div className="mb-3 overflow-hidden rounded-xl border border-[#E6EBE8] bg-[#0C140F]">
                      <img
                        src={proj.thumbnailUrl}
                        alt={`Thumbnail for ${proj.title}`}
                        className="aspect-video w-full object-cover"
                      />
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[10px] font-semibold text-[#92400E]">
                      {proj.aspectRatio}
                    </span>
                    <span className="rounded-full bg-[#DCEADF] px-2.5 py-0.5 text-[10px] font-semibold text-[#15803D]">
                      DONE
                    </span>
                  </div>
                  <h3 className="mt-2.5 truncate text-sm font-semibold text-[#111827]">
                    {proj.title}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-xs text-[#6B7280]">
                    {proj.suggestedMetadata?.description || proj.rawScript}
                  </p>
                </div>

                <div className="mt-4 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => dispatch(setActiveProjectId(proj.id))}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[#E6EBE8] bg-white px-3 py-2 text-xs font-medium text-[#111827] hover:bg-[#DCEADF]"
                  >
                    <Clapperboard className="h-3.5 w-3.5 text-[#15803D]" />
                    Studio
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedForPublish(proj)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#0F1712] px-3 py-2 text-xs font-medium text-white hover:bg-[#1C2A21]"
                  >
                    <Send className="h-3.5 w-3.5 text-[#22C55E]" />
                    Publish
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <PlatformConnect />

      {selectedForPublish && (
        <PublishModal
          project={selectedForPublish}
          isOpen={Boolean(selectedForPublish)}
          onClose={() => setSelectedForPublish(null)}
        />
      )}
    </div>
  );
}
