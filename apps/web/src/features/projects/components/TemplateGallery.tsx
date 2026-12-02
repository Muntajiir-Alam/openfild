import {
  VIDEO_TEMPLATE_CATEGORIES,
  VideoTemplate,
  getOpuscarStyle,
} from '@studio/shared-types';
import {
  Clock,
  Globe2,
  Loader2,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useAppDispatch } from '@/app/store';
import {
  useDeleteTemplateMutation,
  useGetTemplatesQuery,
} from '@/features/projects/templatesApi';
import { ConfirmModal } from '@/shared/ui/ConfirmModal';
import { pushToast } from '@/shared/ui/toastSlice';

interface TemplateGalleryProps {
  onSelectTemplate: (template: VideoTemplate) => void;
  compact?: boolean;
}

export function TemplateGallery({
  onSelectTemplate,
  compact = false,
}: TemplateGalleryProps) {
  const dispatch = useAppDispatch();
  const { data: templates = [], isLoading } = useGetTemplatesQuery();
  const [deleteTemplate, { isLoading: isDeleting }] = useDeleteTemplateMutation();

  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [pendingDelete, setPendingDelete] = useState<VideoTemplate | null>(null);

  const filteredTemplates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return templates.filter((tpl) => {
      if (selectedCategory === 'My Templates' && !tpl.isCustom) return false;
      if (
        selectedCategory !== 'All' &&
        selectedCategory !== 'My Templates' &&
        tpl.category !== selectedCategory
      ) {
        return false;
      }
      if (!q) return true;
      return (
        tpl.title.toLowerCase().includes(q) ||
        tpl.description.toLowerCase().includes(q) ||
        tpl.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [templates, selectedCategory, search]);

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    try {
      await deleteTemplate(pendingDelete.id).unwrap();
      dispatch(
        pushToast({
          title: 'Custom template deleted',
          message: pendingDelete.title,
          variant: 'info',
        }),
      );
    } catch {
      dispatch(
        pushToast({
          title: 'Failed to delete template',
          variant: 'error',
        }),
      );
    } finally {
      setPendingDelete(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {['All', 'My Templates', ...VIDEO_TEMPLATE_CATEGORIES].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                selectedCategory === cat
                  ? 'bg-[#0F1712] text-white'
                  : 'border border-[#E6EBE8] bg-[#F5F7F6] text-[#6B7280] hover:text-[#111827]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-56">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search templates..."
            className="w-full rounded-full border border-[#E6EBE8] bg-[#F5F7F6] py-1.5 pl-8 pr-3 text-xs text-[#111827] focus:border-[#22C55E] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-10 text-xs text-[#6B7280]">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#22C55E]" />
          Loading ready-made templates...
        </div>
      ) : filteredTemplates.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#E6EBE8] bg-[#F5F7F6] p-8 text-center text-xs text-[#6B7280]">
          No templates matched your filter. Try &quot;All&quot; or save your own custom template from any project.
        </div>
      ) : (
        <div
          className={`grid grid-cols-1 gap-4 ${
            compact ? 'md:grid-cols-2' : 'md:grid-cols-2 xl:grid-cols-3'
          }`}
        >
          {filteredTemplates.map((tpl) => {
            const styleDef = getOpuscarStyle(tpl.stylePreset);
            const [r1, g1, b1] = styleDef.proceduralTheme.topRgb;
            const [r2, g2, b2] = styleDef.proceduralTheme.bottomRgb;
            const [gr, gg, gb] = styleDef.proceduralTheme.glowRgb;

            return (
              <div
                key={tpl.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-[#E6EBE8] bg-white shadow-sm transition hover:border-[#22C55E]"
              >
                {/* Stylised Opuscar Preview Banner (guaranteed zero 404) */}
                <div
                  className="relative flex flex-col justify-between p-4 text-white"
                  style={{
                    background: `radial-gradient(circle at 85% 20%, rgba(${gr},${gg},${gb},0.35), transparent 55%), linear-gradient(135deg, rgb(${r1},${g1},${b1}), rgb(${r2},${g2},${b2}))`,
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-semibold backdrop-blur-sm">
                      {tpl.category}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {tpl.isCustom && (
                        <span className="rounded-full bg-[#22C55E] px-2 py-0.5 text-[10px] font-bold text-[#0C140F]">
                          Saved
                        </span>
                      )}
                      <span className="rounded-full bg-black/40 px-2 py-0.5 font-mono text-[10px]">
                        {tpl.aspectRatio}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4">
                    <p className="text-sm font-bold leading-snug">{tpl.title}</p>
                    <p className="mt-0.5 text-[10px] text-white/75">
                      {styleDef.label}
                    </p>
                  </div>
                </div>

                <div className="flex flex-1 flex-col p-4">
                  <p className="line-clamp-2 text-xs leading-relaxed text-[#6B7280]">
                    {tpl.description}
                  </p>

                  <div className="mt-3 flex flex-wrap items-center gap-2 text-[10px] font-medium text-[#6B7280]">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#F5F7F6] px-2 py-0.5">
                      <Clock className="h-3 w-3 text-[#15803D]" />~{tpl.estimatedDurationSec}s
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#F5F7F6] px-2 py-0.5">
                      <Globe2 className="h-3 w-3 text-[#15803D]" />
                      {tpl.locale}
                    </span>
                  </div>

                  <div className="mt-auto flex items-center gap-2 pt-4">
                    <button
                      type="button"
                      onClick={() => onSelectTemplate(tpl)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#0F1712] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#1C2A21]"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-[#22C55E]" />
                      Use Template
                    </button>

                    {tpl.isCustom && (
                      <button
                        type="button"
                        onClick={() => setPendingDelete(tpl)}
                        title="Delete custom template"
                        aria-label={`Delete ${tpl.title}`}
                        className="rounded-full border border-[#E6EBE8] bg-[#F5F7F6] p-2 text-[#EF4444] hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmModal
        open={Boolean(pendingDelete)}
        title="Delete Custom Template?"
        description={`Remove "${pendingDelete?.title}" from your saved templates? Existing video projects will not be affected.`}
        isLoading={isDeleting}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
