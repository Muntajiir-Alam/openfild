import {
  BrandKitDTO,
  CharacterDTO,
  LOGO_POSITIONS,
  LogoPosition,
  MediaAssetCategory,
  MediaAssetDTO,
  OPUSCAR_STYLES,
} from '@studio/shared-types';
import {
  Download,
  Edit3,
  Film,
  FolderOpen,
  ImageIcon,
  Loader2,
  Music,
  Palette,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { ChangeEvent, FormEvent, useMemo, useRef, useState } from 'react';
import { useAppDispatch } from '@/app/store';
import { VoiceSelector } from '@/features/audio/components/VoiceSelector';
import { ConfirmModal } from '@/shared/ui/ConfirmModal';
import { pushToast } from '@/shared/ui/toastSlice';
import {
  useCreateBrandKitMutation,
  useCreateCharacterMutation,
  useDeleteBrandKitMutation,
  useDeleteCharacterMutation,
  useDeleteMediaAssetMutation,
  useGenerateCharacterPreviewMutation,
  useGetBrandKitsQuery,
  useGetCharactersQuery,
  useGetMediaAssetsQuery,
  useUpdateBrandKitMutation,
  useUpdateCharacterMutation,
  useUpdateMediaAssetMutation,
  useUploadBrandKitLogoMutation,
  useUploadMediaAssetsMutation,
} from './vaultApi';

const STYLE_PRESETS = OPUSCAR_STYLES.map((s) => ({
  value: s.id,
  label: `${s.label} (${s.category})`,
}));

export function VaultPage() {
  const dispatch = useAppDispatch();
  const [activeTab, setActiveTab] = useState<'characters' | 'brand-kits' | 'assets'>(
    'characters',
  );
  const assetUploadInputRef = useRef<HTMLInputElement>(null);

  const { data: characters = [], isLoading: loadingChars } = useGetCharactersQuery();
  const { data: brandKits = [], isLoading: loadingKits } = useGetBrandKitsQuery();
  const { data: mediaAssets = [], isLoading: loadingAssets } = useGetMediaAssetsQuery();

  const [createCharacter, { isLoading: isCreatingChar }] = useCreateCharacterMutation();
  const [updateCharacter, { isLoading: isUpdatingChar }] = useUpdateCharacterMutation();
  const [deleteCharacter] = useDeleteCharacterMutation();
  const [generatePreview] = useGenerateCharacterPreviewMutation();

  const [createBrandKit, { isLoading: isCreatingKit }] = useCreateBrandKitMutation();
  const [updateBrandKit, { isLoading: isUpdatingKit }] = useUpdateBrandKitMutation();
  const [deleteBrandKit] = useDeleteBrandKitMutation();
  const [uploadLogo, { isLoading: isUploadingLogo }] = useUploadBrandKitLogoMutation();

  const [uploadMediaAssets, { isLoading: isUploadingAssets }] =
    useUploadMediaAssetsMutation();
  const [updateMediaAsset] = useUpdateMediaAssetMutation();
  const [deleteMediaAsset] = useDeleteMediaAssetMutation();

  const [assetCategoryFilter, setAssetCategoryFilter] = useState<
    'all' | MediaAssetCategory
  >('all');
  const [editingAsset, setEditingAsset] = useState<MediaAssetDTO | null>(null);
  const [assetNameDraft, setAssetNameDraft] = useState('');
  const [pendingDelete, setPendingDelete] = useState<{
    kind: 'character' | 'brand-kit' | 'asset';
    id: string;
    label: string;
  } | null>(null);

  const filteredAssets = useMemo(() => {
    if (assetCategoryFilter === 'all') return mediaAssets;
    return mediaAssets.filter((a) => a.category === assetCategoryFilter);
  }, [mediaAssets, assetCategoryFilter]);

  // Character Modal State
  const [charModalOpen, setCharModalOpen] = useState(false);
  const [editingChar, setEditingChar] = useState<CharacterDTO | null>(null);
  const [charName, setCharName] = useState('');
  const [charRole, setCharRole] = useState('');
  const [charDesc, setCharDesc] = useState('');
  const [charSeed, setCharSeed] = useState('424242');
  const [generatingCharId, setGeneratingCharId] = useState<string | null>(null);

  // Brand Kit Modal State
  const [kitModalOpen, setKitModalOpen] = useState(false);
  const [editingKit, setEditingKit] = useState<BrandKitDTO | null>(null);
  const [kitName, setKitName] = useState('');
  const [kitPos, setKitPos] = useState<LogoPosition>('top-right');
  const [kitOpacity, setKitOpacity] = useState(0.75);
  const [kitStylePreset, setKitStylePreset] = useState('dark_documentary');
  const [kitVoiceId, setKitVoiceId] = useState('hi-IN-MadhurNeural');
  const [kitPrimaryColor, setKitPrimaryColor] = useState('#FFFFFF');
  const [kitHighlightColor, setKitHighlightColor] = useState('#22C55E');
  const [kitStrokeColor, setKitStrokeColor] = useState('#000000');
  const [kitLogoFile, setKitLogoFile] = useState<File | null>(null);

  const openCreateCharModal = () => {
    setEditingChar(null);
    setCharName('');
    setCharRole('');
    setCharDesc('');
    setCharSeed(String(Math.floor(Math.random() * 900_000) + 1000));
    setCharModalOpen(true);
  };

  const openEditCharModal = (c: CharacterDTO) => {
    setEditingChar(c);
    setCharName(c.name);
    setCharRole(c.role ?? '');
    setCharDesc(c.visualDescription);
    setCharSeed(String(c.defaultSeed));
    setCharModalOpen(true);
  };

  const handleSaveCharacter = async (e: FormEvent) => {
    e.preventDefault();
    const seedNum = Number.parseInt(charSeed, 10) || 424242;
    if (editingChar) {
      await updateCharacter({
        id: editingChar.id,
        body: {
          name: charName.trim(),
          role: charRole.trim() || null,
          visualDescription: charDesc.trim(),
          defaultSeed: seedNum,
        },
      }).unwrap();
    } else {
      await createCharacter({
        name: charName.trim(),
        role: charRole.trim() || null,
        visualDescription: charDesc.trim(),
        defaultSeed: seedNum,
      }).unwrap();
    }
    setCharModalOpen(false);
  };

  const handleGenerateCharPreview = async (id: string) => {
    setGeneratingCharId(id);
    try {
      await generatePreview(id).unwrap();
    } finally {
      setGeneratingCharId(null);
    }
  };

  const openCreateKitModal = () => {
    setEditingKit(null);
    setKitName('');
    setKitPos('top-right');
    setKitOpacity(0.75);
    setKitStylePreset('dark_documentary');
    setKitVoiceId('hi-IN-MadhurNeural');
    setKitPrimaryColor('#FFFFFF');
    setKitHighlightColor('#22C55E');
    setKitStrokeColor('#000000');
    setKitLogoFile(null);
    setKitModalOpen(true);
  };

  const openEditKitModal = (kit: BrandKitDTO) => {
    setEditingKit(kit);
    setKitName(kit.name);
    setKitPos(kit.logoPosition);
    setKitOpacity(kit.logoOpacity);
    setKitStylePreset(kit.defaultStylePreset);
    setKitVoiceId(kit.defaultVoiceId);
    setKitPrimaryColor(kit.captionTheme.primaryColor);
    setKitHighlightColor(kit.captionTheme.highlightColor);
    setKitStrokeColor(kit.captionTheme.strokeColor);
    setKitLogoFile(null);
    setKitModalOpen(true);
  };

  const handleSaveBrandKit = async (e: FormEvent) => {
    e.preventDefault();
    const payload = {
      name: kitName.trim(),
      logoPosition: kitPos,
      logoOpacity: kitOpacity,
      defaultStylePreset: kitStylePreset,
      defaultVoiceId: kitVoiceId,
      captionTheme: {
        primaryColor: kitPrimaryColor,
        highlightColor: kitHighlightColor,
        strokeColor: kitStrokeColor,
      },
    };

    let saved: BrandKitDTO;
    if (editingKit) {
      saved = await updateBrandKit({ id: editingKit.id, body: payload }).unwrap();
    } else {
      saved = await createBrandKit(payload).unwrap();
    }

    if (kitLogoFile) {
      await uploadLogo({ id: saved.id, file: kitLogoFile }).unwrap();
    }

    setKitModalOpen(false);
  };

  const handleLogoFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setKitLogoFile(file);
  };

  return (
    <div className="space-y-5">
      {/* Top Switcher & CTA Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E6EBE8] bg-white p-5 shadow-sm">
        <div className="inline-flex rounded-full border border-[#E6EBE8] bg-[#F5F7F6] p-1">
          <button
            type="button"
            onClick={() => setActiveTab('characters')}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition ${
              activeTab === 'characters'
                ? 'bg-[#0F1712] text-white'
                : 'text-[#6B7280] hover:text-[#111827]'
            }`}
          >
            <Users className="h-3.5 w-3.5 text-[#22C55E]" />
            Characters ({characters.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('brand-kits')}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition ${
              activeTab === 'brand-kits'
                ? 'bg-[#0F1712] text-white'
                : 'text-[#6B7280] hover:text-[#111827]'
            }`}
          >
            <Palette className="h-3.5 w-3.5 text-[#22C55E]" />
            Brand Kits ({brandKits.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('assets')}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition ${
              activeTab === 'assets'
                ? 'bg-[#0F1712] text-white'
                : 'text-[#6B7280] hover:text-[#111827]'
            }`}
          >
            <FolderOpen className="h-3.5 w-3.5 text-[#22C55E]" />
            Local Assets ({mediaAssets.length})
          </button>
        </div>

        {activeTab === 'assets' ? (
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#0F1712] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#1C2A21]">
            {isUploadingAssets ? (
              <Loader2 className="h-4 w-4 animate-spin text-[#22C55E]" />
            ) : (
              <Upload className="h-4 w-4 text-[#22C55E]" />
            )}
            {isUploadingAssets ? 'Uploading Files...' : 'Upload Local Media'}
            <input
              ref={assetUploadInputRef}
              type="file"
              multiple
              accept="image/png,image/jpeg,image/webp,video/mp4,video/webm,audio/mpeg,audio/wav,audio/mp4,audio/ogg"
              onChange={async (e) => {
                const files = Array.from(e.target.files ?? []);
                e.target.value = '';
                if (files.length === 0) return;
                try {
                  const uploaded = await uploadMediaAssets({ files }).unwrap();
                  dispatch(
                    pushToast({
                      title: `Uploaded ${uploaded.length} asset${uploaded.length > 1 ? 's' : ''}`,
                      variant: 'success',
                    }),
                  );
                } catch {
                  dispatch(
                    pushToast({
                      title: 'Asset upload failed',
                      message: 'Verify file size (<=100MB) and supported format.',
                      variant: 'error',
                    }),
                  );
                }
              }}
              className="hidden"
            />
          </label>
        ) : (
          <button
            type="button"
            onClick={
              activeTab === 'characters' ? openCreateCharModal : openCreateKitModal
            }
            className="inline-flex items-center gap-2 rounded-full bg-[#0F1712] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#1C2A21]"
          >
            <Plus className="h-4 w-4 text-[#22C55E]" />
            {activeTab === 'characters' ? 'New Locked Character' : 'New Brand Kit'}
          </button>
        )}
      </div>

      {/* Characters Tab */}
      {activeTab === 'characters' && (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {loadingChars ? (
            <div className="col-span-full flex items-center justify-center py-12 text-xs text-[#6B7280]">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#22C55E]" />
              Loading character vault...
            </div>
          ) : characters.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-dashed border-[#E6EBE8] bg-white p-12 text-center">
              <UserCheck className="mx-auto h-8 w-8 text-[#15803D]" />
              <p className="mt-2 text-sm font-semibold text-[#111827]">
                No Locked Characters Yet
              </p>
              <p className="mt-1 text-xs text-[#6B7280]">
                Save recurring protagonists or hosts so every video keeps the exact same face, outfit, and seed.
              </p>
            </div>
          ) : (
            characters.map((char) => {
              const isGen = generatingCharId === char.id;
              return (
                <div
                  key={char.id}
                  className="flex flex-col overflow-hidden rounded-2xl border border-[#E6EBE8] bg-white shadow-sm"
                >
                  <div className="relative aspect-square w-full bg-[#0D1710]">
                    {isGen ? (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-white">
                        <Loader2 className="h-6 w-6 animate-spin text-[#22C55E]" />
                        <span className="text-xs">Generating 768×768 portrait...</span>
                      </div>
                    ) : char.previewImageUrl ? (
                      <img
                        src={char.previewImageUrl}
                        alt={char.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-gray-400">
                        <ImageIcon className="h-7 w-7" />
                        <span className="text-xs">No preview generated yet</span>
                      </div>
                    )}
                    <span className="absolute left-3 top-3 rounded-full bg-[#0C140F]/85 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#22C55E] backdrop-blur-sm">
                      seed: {char.defaultSeed}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col p-4">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="truncate text-sm font-semibold text-[#111827]">
                        {char.name}
                      </h3>
                      {char.role && (
                        <span className="shrink-0 rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[10px] font-semibold text-[#92400E]">
                          {char.role}
                        </span>
                      )}
                    </div>

                    <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-[#6B7280]">
                      {char.visualDescription}
                    </p>

                    <div className="mt-auto flex items-center justify-between gap-2 pt-4">
                      <button
                        type="button"
                        disabled={isGen}
                        onClick={() => void handleGenerateCharPreview(char.id)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#0F1712] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1C2A21] disabled:opacity-50"
                      >
                        <Sparkles className="h-3.5 w-3.5 text-[#22C55E]" />
                        {isGen ? 'Generating...' : 'Generate Preview'}
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditCharModal(char)}
                        aria-label={`Edit ${char.name}`}
                        className="rounded-full border border-[#E6EBE8] bg-[#F5F7F6] p-2 text-[#111827] hover:bg-[#DCEADF]"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setPendingDelete({
                            kind: 'character',
                            id: char.id,
                            label: char.name,
                          })
                        }
                        aria-label={`Delete ${char.name}`}
                        className="rounded-full border border-[#E6EBE8] bg-[#F5F7F6] p-2 text-[#EF4444] hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Brand Kits Tab */}
      {activeTab === 'brand-kits' && (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {loadingKits ? (
            <div className="col-span-full flex items-center justify-center py-12 text-xs text-[#6B7280]">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#22C55E]" />
              Loading brand kits...
            </div>
          ) : brandKits.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-dashed border-[#E6EBE8] bg-white p-12 text-center">
              <Palette className="mx-auto h-8 w-8 text-[#15803D]" />
              <p className="mt-2 text-sm font-semibold text-[#111827]">
                No Brand Kits Created Yet
              </p>
              <p className="mt-1 text-xs text-[#6B7280]">
                Save your channel watermark, default voice, style preset, and caption colors.
              </p>
            </div>
          ) : (
            brandKits.map((kit) => (
              <div
                key={kit.id}
                className="flex flex-col justify-between rounded-2xl border border-[#E6EBE8] bg-white p-5 shadow-sm"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E6EBE8] bg-[#0D1710] p-1.5">
                        {kit.logoUrl ? (
                          <img
                            src={kit.logoUrl}
                            alt={kit.name}
                            className="h-full w-full object-contain"
                          />
                        ) : (
                          <Palette className="h-5 w-5 text-[#22C55E]" />
                        )}
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-[#111827]">
                          {kit.name}
                        </h3>
                        <p className="text-[11px] text-[#6B7280]">
                          Logo: {kit.logoPosition} ({Math.round(kit.logoOpacity * 100)}%)
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditKitModal(kit)}
                        aria-label={`Edit ${kit.name}`}
                        className="rounded-full p-1.5 text-[#6B7280] hover:bg-[#F5F7F6] hover:text-[#111827]"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingDelete({
                            kind: 'brand-kit',
                            id: kit.id,
                            label: kit.name,
                          })
                        }
                        aria-label={`Delete ${kit.name}`}
                        className="rounded-full p-1.5 text-[#EF4444] hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Default Voice & Style Pills */}
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[10px] font-semibold text-[#92400E]">
                      {kit.defaultStylePreset}
                    </span>
                    <span className="rounded-full bg-[#DCEADF] px-2.5 py-0.5 text-[10px] font-semibold text-[#15803D]">
                      {kit.defaultVoiceId}
                    </span>
                  </div>

                  {/* Color Swatches */}
                  <div className="mt-4 flex items-center justify-between rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-3 py-2 text-[11px]">
                    <span className="font-medium text-[#6B7280]">Caption Theme</span>
                    <div className="flex items-center gap-2">
                      <span
                        title={`Primary: ${kit.captionTheme.primaryColor}`}
                        className="h-4 w-4 rounded-full border border-gray-300"
                        style={{ backgroundColor: kit.captionTheme.primaryColor }}
                      />
                      <span
                        title={`Highlight: ${kit.captionTheme.highlightColor}`}
                        className="h-4 w-4 rounded-full border border-gray-300"
                        style={{ backgroundColor: kit.captionTheme.highlightColor }}
                      />
                      <span
                        title={`Stroke: ${kit.captionTheme.strokeColor}`}
                        className="h-4 w-4 rounded-full border border-gray-300"
                        style={{ backgroundColor: kit.captionTheme.strokeColor }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Character Create/Edit Modal */}
      {charModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B120D]/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-[#E6EBE8] bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#111827]">
                {editingChar ? 'Edit Locked Character' : 'New Locked Character'}
              </h2>
              <button
                type="button"
                onClick={() => setCharModalOpen(false)}
                className="rounded-full p-1.5 text-[#6B7280] hover:bg-[#F5F7F6]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCharacter} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
                    Character Name
                  </label>
                  <input
                    type="text"
                    required
                    value={charName}
                    onChange={(e) => setCharName(e.target.value)}
                    placeholder="e.g., Inspector Arjun"
                    className="w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-3 py-2 text-xs text-[#111827] focus:border-[#22C55E] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
                    Role (Optional)
                  </label>
                  <input
                    type="text"
                    value={charRole}
                    onChange={(e) => setCharRole(e.target.value)}
                    placeholder="e.g., Protagonist"
                    className="w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-3 py-2 text-xs text-[#111827] focus:border-[#22C55E] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
                  Locked English Visual Description
                </label>
                <textarea
                  rows={4}
                  required
                  value={charDesc}
                  onChange={(e) => setCharDesc(e.target.value)}
                  placeholder="32-year-old Indian detective, sharp jawline, charcoal trench coat, silver wristwatch, dramatic rim lighting..."
                  className="w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-3 py-2 text-xs text-[#111827] focus:border-[#22C55E] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
                  Consistent Seed
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={charSeed}
                  onChange={(e) => setCharSeed(e.target.value)}
                  className="w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-3 py-2 font-mono text-xs text-[#111827] focus:border-[#22C55E] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCharModalOpen(false)}
                  className="rounded-full border border-[#E6EBE8] bg-[#F5F7F6] px-4 py-2 font-semibold text-[#111827]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreatingChar || isUpdatingChar}
                  className="rounded-full bg-[#0F1712] px-5 py-2 font-semibold text-white hover:bg-[#1C2A21] disabled:opacity-50"
                >
                  Save Character
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Brand Kit Create/Edit Modal */}
      {kitModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B120D]/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-[#E6EBE8] bg-white p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#111827]">
                {editingKit ? 'Edit Brand Kit' : 'New Channel Brand Kit'}
              </h2>
              <button
                type="button"
                onClick={() => setKitModalOpen(false)}
                className="rounded-full p-1.5 text-[#6B7280] hover:bg-[#F5F7F6]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveBrandKit} className="space-y-4 text-xs">
              <div>
                <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
                  Channel / Brand Name
                </label>
                <input
                  type="text"
                  required
                  value={kitName}
                  onChange={(e) => setKitName(e.target.value)}
                  placeholder="e.g., History Shorts Channel"
                  className="w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-3 py-2 text-xs text-[#111827] focus:border-[#22C55E] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
                    Default Style Preset
                  </label>
                  <select
                    value={kitStylePreset}
                    onChange={(e) => setKitStylePreset(e.target.value)}
                    className="w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-3 py-2 text-xs text-[#111827]"
                  >
                    {STYLE_PRESETS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
                    Default Voice
                  </label>
                  <VoiceSelector value={kitVoiceId} onChange={setKitVoiceId} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
                    Watermark Position
                  </label>
                  <select
                    value={kitPos}
                    onChange={(e) => setKitPos(e.target.value as LogoPosition)}
                    className="w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-3 py-2 text-xs text-[#111827]"
                  >
                    {LOGO_POSITIONS.map((pos) => (
                      <option key={pos} value={pos}>
                        {pos}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
                    Logo Opacity ({Math.round(kitOpacity * 100)}%)
                  </label>
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={kitOpacity}
                    onChange={(e) => setKitOpacity(Number(e.target.value))}
                    className="mt-2 w-full accent-[#22C55E]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
                  Watermark Logo (PNG / WebP, max 2MB)
                </label>
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#E6EBE8] bg-[#F5F7F6] px-3 py-3 text-xs font-medium text-[#111827] hover:border-[#22C55E]">
                  <Upload className="h-4 w-4 text-[#15803D]" />
                  <span>
                    {kitLogoFile
                      ? kitLogoFile.name
                      : editingKit?.logoUrl
                        ? 'Replace existing PNG/WebP watermark'
                        : 'Upload PNG or WebP watermark'}
                  </span>
                  <input
                    type="file"
                    accept="image/png,image/webp"
                    onChange={handleLogoFileChange}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="grid grid-cols-3 gap-3 rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] p-3">
                <div>
                  <label className="mb-1 block text-[10px] font-semibold text-[#6B7280]">
                    Text Color
                  </label>
                  <input
                    type="color"
                    value={kitPrimaryColor}
                    onChange={(e) => setKitPrimaryColor(e.target.value)}
                    className="h-8 w-full cursor-pointer rounded border-0 bg-transparent"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-semibold text-[#6B7280]">
                    Highlight
                  </label>
                  <input
                    type="color"
                    value={kitHighlightColor}
                    onChange={(e) => setKitHighlightColor(e.target.value)}
                    className="h-8 w-full cursor-pointer rounded border-0 bg-transparent"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-semibold text-[#6B7280]">
                    Stroke
                  </label>
                  <input
                    type="color"
                    value={kitStrokeColor}
                    onChange={(e) => setKitStrokeColor(e.target.value)}
                    className="h-8 w-full cursor-pointer rounded border-0 bg-transparent"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setKitModalOpen(false)}
                  className="rounded-full border border-[#E6EBE8] bg-[#F5F7F6] px-4 py-2 font-semibold text-[#111827]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreatingKit || isUpdatingKit || isUploadingLogo}
                  className="rounded-full bg-[#0F1712] px-5 py-2 font-semibold text-white hover:bg-[#1C2A21] disabled:opacity-50"
                >
                  {isUploadingLogo ? 'Uploading Logo...' : 'Save Brand Kit'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Local Assets & Media Tab */}
      {activeTab === 'assets' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6EBE8] bg-white px-5 py-3 shadow-sm">
            <div className="flex flex-wrap gap-1.5">
              {(['all', 'image', 'video', 'audio'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setAssetCategoryFilter(cat)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize transition ${
                    assetCategoryFilter === cat
                      ? 'bg-[#0F1712] text-white'
                      : 'bg-[#F5F7F6] text-[#6B7280] hover:text-[#111827]'
                  }`}
                >
                  {cat === 'all' ? `All (${mediaAssets.length})` : `${cat}s`}
                </button>
              ))}
            </div>
            <p className="text-xs text-[#6B7280]">
              Upload PNG, JPG, WebP, MP4, WebM, MP3, WAV &amp; M4A to reuse across any project.
            </p>
          </div>

          {loadingAssets ? (
            <div className="flex items-center justify-center py-12 text-xs text-[#6B7280]">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#22C55E]" />
              Loading local media assets...
            </div>
          ) : filteredAssets.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#E6EBE8] bg-white p-12 text-center">
              <FolderOpen className="mx-auto h-8 w-8 text-[#15803D]" />
              <p className="mt-2 text-sm font-semibold text-[#111827]">
                No Local Media Assets Yet
              </p>
              <p className="mt-1 text-xs text-[#6B7280]">
                Upload your own B-roll videos, images, logos, or background music to use directly in scenes.
              </p>
              <button
                type="button"
                onClick={() => assetUploadInputRef.current?.click()}
                className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#0F1712] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1C2A21]"
              >
                <Upload className="h-3.5 w-3.5 text-[#22C55E]" />
                Choose Local Files
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
              {filteredAssets.map((asset) => (
                <div
                  key={asset.id}
                  className="flex flex-col overflow-hidden rounded-2xl border border-[#E6EBE8] bg-white shadow-sm"
                >
                  <div className="relative aspect-video bg-[#0D1710]">
                    {asset.category === 'video' ? (
                      <video
                        src={asset.mediaUrl}
                        controls
                        muted
                        playsInline
                        className="h-full w-full object-cover"
                      />
                    ) : asset.category === 'audio' ? (
                      <div className="flex h-full flex-col items-center justify-center gap-2 px-4">
                        <Music className="h-8 w-8 text-[#22C55E]" />
                        <audio controls src={asset.mediaUrl} className="h-9 w-full" />
                      </div>
                    ) : (
                      <img
                        src={asset.mediaUrl}
                        alt={asset.name}
                        className="h-full w-full object-cover"
                      />
                    )}
                    <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#0D1710]/85 px-2.5 py-0.5 text-[10px] font-semibold uppercase text-[#22C55E] backdrop-blur-sm">
                      {asset.category === 'video' ? (
                        <Film className="h-3 w-3" />
                      ) : asset.category === 'audio' ? (
                        <Music className="h-3 w-3" />
                      ) : (
                        <ImageIcon className="h-3 w-3" />
                      )}
                      {asset.category}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 p-4">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#111827]">
                        {asset.name}
                      </p>
                      <p className="text-[11px] text-[#6B7280]">
                        {Math.max(1, Math.round(asset.fileSizeBytes / 1024))} KB ·{' '}
                        {new Date(asset.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <a
                        href={asset.mediaUrl}
                        download={asset.name}
                        title="Download"
                        className="rounded-full border border-[#E6EBE8] bg-[#F5F7F6] p-2 text-[#111827] hover:bg-[#DCEADF]"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingAsset(asset);
                          setAssetNameDraft(asset.name);
                        }}
                        title="Rename asset"
                        className="rounded-full border border-[#E6EBE8] bg-[#F5F7F6] p-2 text-[#111827] hover:bg-[#DCEADF]"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingDelete({
                            kind: 'asset',
                            id: asset.id,
                            label: asset.name,
                          })
                        }
                        title="Delete asset"
                        className="rounded-full border border-[#E6EBE8] bg-[#F5F7F6] p-2 text-[#EF4444] hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Rename Asset Modal */}
      {editingAsset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B120D]/80 p-4 backdrop-blur-sm">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!assetNameDraft.trim()) return;
              await updateMediaAsset({
                id: editingAsset.id,
                body: { name: assetNameDraft.trim() },
              }).unwrap();
              dispatch(pushToast({ title: 'Asset renamed', variant: 'success' }));
              setEditingAsset(null);
            }}
            className="w-full max-w-sm rounded-2xl border border-[#E6EBE8] bg-white p-5 shadow-2xl"
          >
            <h3 className="text-sm font-semibold text-[#111827]">Rename Asset</h3>
            <input
              type="text"
              required
              value={assetNameDraft}
              onChange={(e) => setAssetNameDraft(e.target.value)}
              className="mt-3 w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-3 py-2 text-xs text-[#111827] focus:border-[#22C55E] focus:bg-white focus:outline-none"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingAsset(null)}
                className="rounded-full border border-[#E6EBE8] bg-[#F5F7F6] px-4 py-1.5 text-xs font-semibold text-[#111827]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-full bg-[#0F1712] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#1C2A21]"
              >
                Save Name
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(pendingDelete)}
        title={`Delete ${
          pendingDelete?.kind === 'character'
            ? 'Character'
            : pendingDelete?.kind === 'brand-kit'
              ? 'Brand Kit'
              : 'Local Asset'
        }?`}
        description={`Are you sure you want to permanently remove "${pendingDelete?.label}" from your Vault?`}
        onCancel={() => setPendingDelete(null)}
        onConfirm={async () => {
          if (!pendingDelete) return;
          if (pendingDelete.kind === 'character') {
            await deleteCharacter(pendingDelete.id).unwrap();
          } else if (pendingDelete.kind === 'brand-kit') {
            await deleteBrandKit(pendingDelete.id).unwrap();
          } else {
            await deleteMediaAsset(pendingDelete.id).unwrap();
          }
          dispatch(
            pushToast({
              title: `${pendingDelete.label} deleted`,
              variant: 'info',
            }),
          );
          setPendingDelete(null);
        }}
      />
    </div>
  );
}
