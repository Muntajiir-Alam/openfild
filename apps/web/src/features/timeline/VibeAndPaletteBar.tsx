import { ExtractedPalette, SceneDTO } from '@studio/shared-types';
import { VIBE_PRESET_LIST } from '@studio/video-engine/browser';
import {
  Check,
  Loader2,
  Palette,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { ChangeEvent, useMemo, useRef, useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/store';
import { useGetIngredientsQuery } from '@/features/vault/vaultApi';
import {
  extractPaletteFromFile,
  extractPaletteFromImageUrl,
} from './PaletteExtractor';
import {
  applyColorPalette,
  applyVibePreset,
  clearColorPaletteLock,
} from './timelineSlice';

interface VibeAndPaletteBarProps {
  scenes: SceneDTO[];
}

export function VibeAndPaletteBar({ scenes }: VibeAndPaletteBarProps) {
  const dispatch = useAppDispatch();
  const present = useAppSelector((state) => state.timeline.present);
  const { data: ingredients = [] } = useGetIngredientsQuery();

  const [paletteModalOpen, setPaletteModalOpen] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [draftPalette, setDraftPalette] = useState<ExtractedPalette | null>(
    present?.paletteLock ?? null,
  );
  const fileInputRef = useRef<HTMLInputElement>(null);

  const referenceImages = useMemo(() => {
    const items: Array<{ label: string; url: string; kind: 'Ingredient' | 'Scene' }> =
      [];
    const seen = new Set<string>();

    for (const ing of ingredients) {
      if (ing.imageUrl && !seen.has(ing.imageUrl)) {
        seen.add(ing.imageUrl);
        items.push({ label: ing.name, url: ing.imageUrl, kind: 'Ingredient' });
      }
    }
    for (const s of scenes) {
      if (s.mediaUrl && s.mediaType !== 'video' && !seen.has(s.mediaUrl)) {
        seen.add(s.mediaUrl);
        items.push({
          label: `Scene #${s.orderIndex + 1}`,
          url: s.mediaUrl,
          kind: 'Scene',
        });
      }
    }
    return items;
  }, [ingredients, scenes]);

  if (!present) return null;

  const activeVibeId = present.projectVibe?.vibeId ?? null;
  const activePalette = present.paletteLock ?? null;

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setExtractError(null);
    setExtracting(true);
    try {
      const extracted = await extractPaletteFromFile(file);
      setDraftPalette(extracted);
    } catch (err) {
      setExtractError(
        err instanceof Error ? err.message : 'Failed to extract palette',
      );
    } finally {
      setExtracting(false);
      e.target.value = '';
    }
  };

  const handleExtractFromUrl = async (url: string, label: string) => {
    setExtractError(null);
    setExtracting(true);
    try {
      const extracted = await extractPaletteFromImageUrl(url, label);
      setDraftPalette(extracted);
    } catch (err) {
      setExtractError(
        err instanceof Error ? err.message : 'Failed to extract palette from image',
      );
    } finally {
      setExtracting(false);
    }
  };

  const handleApplyDraftPalette = () => {
    if (!draftPalette) return;
    dispatch(applyColorPalette(draftPalette));
    setPaletteModalOpen(false);
  };

  return (
    <>
      <div className="border-b border-[#E6EBE8] bg-[#F5F7F6]/70 px-3 py-2.5">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
            <Sparkles className="h-3 w-3 text-[#22C55E]" />
            1-Click AI Vibe
          </span>

          <div className="flex items-center gap-1.5">
            {activePalette && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#C8DEC9] bg-[#DCEADF] px-2 py-0.5 text-[9px] font-semibold text-[#15803D]">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: activePalette.primaryAccent }}
                />
                Palette Locked
                <button
                  type="button"
                  onClick={() => dispatch(clearColorPaletteLock())}
                  title="Clear palette lock"
                  className="ml-0.5 hover:text-[#111827]"
                >
                  <X className="h-2.5 w-2.5" />
                </button>
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                setDraftPalette(activePalette);
                setExtractError(null);
                setPaletteModalOpen(true);
              }}
              className="inline-flex items-center gap-1 rounded-full border border-[#E6EBE8] bg-white px-2.5 py-0.5 text-[10px] font-semibold text-[#111827] shadow-sm transition hover:border-[#22C55E]"
            >
              <Palette className="h-3 w-3 text-[#22C55E]" />
              🎨 Match Reference Palette
            </button>
          </div>
        </div>

        {/* 5 Studio Vibe Pills */}
        <div className="flex gap-1.5 overflow-x-auto pb-0.5">
          {VIBE_PRESET_LIST.map((vibe) => {
            const isSelected = activeVibeId === vibe.id;
            return (
              <button
                key={vibe.id}
                type="button"
                title={vibe.tagline}
                onClick={() => dispatch(applyVibePreset(vibe.id))}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold transition ${
                  isSelected
                    ? 'border-[#22C55E] bg-[#0C140F] text-white shadow-sm ring-1 ring-[#22C55E]/40'
                    : 'border-[#E6EBE8] bg-white text-[#111827] hover:border-[#22C55E]/50'
                }`}
              >
                <span className="flex items-center -space-x-1">
                  {vibe.swatchColors.map((hex, idx) => (
                    <span
                      key={`${vibe.id}-${idx}`}
                      className="h-2.5 w-2.5 rounded-full border border-white/60"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </span>
                <span>{vibe.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Moodboard Color-Grade Palette Lock Modal */}
      {paletteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-[#E6EBE8] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E6EBE8] bg-[#0C140F] px-5 py-4 text-white">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#22C55E]/20 text-[#22C55E]">
                  <Palette className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-sm font-semibold">
                    Moodboard Color-Grade Palette Lock
                  </h3>
                  <p className="text-[11px] text-gray-400">
                    Client-side canvas quantization — zero API cost
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPaletteModalOpen(false)}
                className="rounded-lg p-1 text-gray-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-5 text-xs">
              {extractError && (
                <div className="rounded-xl border border-[#EF4444]/30 bg-red-50 px-3 py-2 text-[#B91C1C]">
                  {extractError}
                </div>
              )}

              {/* Upload Reference Image */}
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => void handleFileUpload(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={extracting}
                  onClick={() => fileInputRef.current?.click()}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-[#22C55E]/60 bg-[#F5F7F6] px-4 py-3 text-xs font-semibold text-[#111827] transition hover:bg-[#DCEADF]/50"
                >
                  {extracting ? (
                    <Loader2 className="h-4 w-4 animate-spin text-[#22C55E]" />
                  ) : (
                    <Upload className="h-4 w-4 text-[#22C55E]" />
                  )}
                  Upload Reference / Moodboard Image
                </button>
              </div>

              {/* Or Pick from Ingredients / Scene Visuals */}
              {referenceImages.length > 0 && (
                <div>
                  <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
                    Or Pick from Ingredients &amp; Scenes
                  </p>
                  <div className="grid max-h-40 grid-cols-4 gap-2 overflow-y-auto">
                    {referenceImages.map((item) => (
                      <button
                        key={item.url}
                        type="button"
                        disabled={extracting}
                        onClick={() => void handleExtractFromUrl(item.url, item.label)}
                        className="group overflow-hidden rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] text-left transition hover:border-[#22C55E]"
                      >
                        <img
                          src={item.url}
                          alt={item.label}
                          className="h-16 w-full object-cover"
                        />
                        <div className="px-1.5 py-1">
                          <p className="truncate text-[10px] font-semibold text-[#111827]">
                            {item.label}
                          </p>
                          <p className="text-[9px] text-[#6B7280]">{item.kind}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Extracted 3-Swatch Preview */}
              {draftPalette && (
                <div className="space-y-3 rounded-2xl border border-[#E6EBE8] bg-[#F5F7F6] p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-[#111827]">
                      Extracted Palette
                      {draftPalette.sourceLabel ? ` · ${draftPalette.sourceLabel}` : ''}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    <label className="rounded-xl border border-[#E6EBE8] bg-white p-2.5">
                      <span className="block text-[9px] font-semibold uppercase text-[#6B7280]">
                        Primary Accent
                      </span>
                      <div className="mt-1.5 flex items-center gap-2">
                        <input
                          type="color"
                          value={draftPalette.primaryAccent}
                          onChange={(e) =>
                            setDraftPalette({
                              ...draftPalette,
                              primaryAccent: e.target.value.toUpperCase(),
                            })
                          }
                          className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                        />
                        <span className="font-mono text-[10px] font-bold text-[#111827]">
                          {draftPalette.primaryAccent}
                        </span>
                      </div>
                      <span className="mt-1 block text-[9px] text-[#6B7280]">
                        Captions &amp; Widgets
                      </span>
                    </label>

                    <label className="rounded-xl border border-[#E6EBE8] bg-white p-2.5">
                      <span className="block text-[9px] font-semibold uppercase text-[#6B7280]">
                        Dark Tone
                      </span>
                      <div className="mt-1.5 flex items-center gap-2">
                        <input
                          type="color"
                          value={draftPalette.darkTone}
                          onChange={(e) =>
                            setDraftPalette({
                              ...draftPalette,
                              darkTone: e.target.value.toUpperCase(),
                            })
                          }
                          className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                        />
                        <span className="font-mono text-[10px] font-bold text-[#111827]">
                          {draftPalette.darkTone}
                        </span>
                      </div>
                      <span className="mt-1 block text-[9px] text-[#6B7280]">
                        Vignette &amp; Cards
                      </span>
                    </label>

                    <label className="rounded-xl border border-[#E6EBE8] bg-white p-2.5">
                      <span className="block text-[9px] font-semibold uppercase text-[#6B7280]">
                        Light Tone
                      </span>
                      <div className="mt-1.5 flex items-center gap-2">
                        <input
                          type="color"
                          value={draftPalette.lightTone}
                          onChange={(e) =>
                            setDraftPalette({
                              ...draftPalette,
                              lightTone: e.target.value.toUpperCase(),
                            })
                          }
                          className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                        />
                        <span className="font-mono text-[10px] font-bold text-[#111827]">
                          {draftPalette.lightTone}
                        </span>
                      </div>
                      <span className="mt-1 block text-[9px] text-[#6B7280]">
                        Primary Caption Text
                      </span>
                    </label>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setPaletteModalOpen(false)}
                  className="rounded-full border border-[#E6EBE8] px-4 py-1.5 text-xs font-semibold text-[#6B7280] hover:text-[#111827]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!draftPalette}
                  onClick={handleApplyDraftPalette}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#22C55E] px-4 py-1.5 text-xs font-bold text-[#0C140F] shadow-sm transition hover:bg-emerald-400 disabled:opacity-40"
                >
                  <Check className="h-3.5 w-3.5" />
                  Lock &amp; Apply Palette
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
