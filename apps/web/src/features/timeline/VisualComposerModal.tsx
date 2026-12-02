import {
  AttachedIngredient,
  INGREDIENT_CATEGORIES,
  IngredientCategory,
  ProjectDTO,
  SceneDTO,
  SceneTake,
} from '@studio/shared-types';
import {
  Check,
  Film,
  FolderOpen,
  Globe,
  Image as ImageIcon,
  Layers,
  Loader2,
  Paperclip,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { ChangeEvent, DragEvent, useEffect, useState } from 'react';
import { useAppDispatch } from '@/app/store';
import {
  useAssignMediaToSceneMutation,
  useAttachMediaToSceneMutation,
  useDeleteSceneTakeMutation,
  useGenerateSceneTakesMutation,
  useSelectSceneTakeMutation,
} from '@/features/scenes/scenesApi';
import { VideoCrawlerModal } from '@/features/scenes/components/VideoCrawlerModal';
import { AssetPickerModal } from '@/features/vault/components/AssetPickerModal';
import {
  useCreateIngredientMutation,
  useDeleteIngredientMutation,
  useGetCharactersQuery,
  useGetIngredientsQuery,
} from '@/features/vault/vaultApi';
import { updateVisualClip } from './timelineSlice';

interface VisualComposerModalProps {
  project: ProjectDTO;
  scene: SceneDTO;
  isOpen: boolean;
  onClose: () => void;
}

export function VisualComposerModal({
  project,
  scene,
  isOpen,
  onClose,
}: VisualComposerModalProps) {
  const dispatch = useAppDispatch();
  const { data: vaultCharacters = [] } = useGetCharactersQuery();
  const { data: vaultIngredients = [] } = useGetIngredientsQuery();
  const [createIngredient, { isLoading: isUploadingIngredient }] =
    useCreateIngredientMutation();
  const [deleteIngredient] = useDeleteIngredientMutation();

  const [generateTakes, { isLoading: isGeneratingTakes, error: takesError }] =
    useGenerateSceneTakesMutation();
  const [selectTake, { isLoading: isSelectingTake }] =
    useSelectSceneTakeMutation();
  const [attachMedia, { isLoading: isAttachingMedia, error: attachError }] =
    useAttachMediaToSceneMutation();
  const [assignMedia] = useAssignMediaToSceneMutation();
  const [deleteTake] = useDeleteSceneTakeMutation();

  const [assetPickerOpen, setAssetPickerOpen] = useState(false);
  const [videoCrawlerOpen, setVideoCrawlerOpen] = useState(false);

  const [prompt, setPrompt] = useState(scene.visualPrompt);
  const [takeCount, setTakeCount] = useState<1 | 2 | 4>(2);
  const [attachedIngredients, setAttachedIngredients] = useState<
    AttachedIngredient[]
  >(scene.attachedIngredients ?? []);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [popoverTab, setPopoverTab] = useState<'characters' | 'ingredients' | 'upload'>(
    'characters',
  );
  const [newIngName, setNewIngName] = useState('');
  const [newIngCategory, setNewIngCategory] =
    useState<IngredientCategory>('prop');
  const [newIngNotes, setNewIngNotes] = useState('');
  const [isDragOver, setIsDragOver] = useState(false);

  useEffect(() => {
    setPrompt(scene.visualPrompt);
    setAttachedIngredients(scene.attachedIngredients ?? []);
  }, [scene.id, scene.visualPrompt, scene.attachedIngredients]);

  if (!isOpen) return null;

  const takes = scene.takes ?? [];

  const handleAttachIngredientItem = (item: AttachedIngredient) => {
    setAttachedIngredients((prev) => {
      if (
        prev.some(
          (p) =>
            p.label === item.label &&
            p.imageUrl === item.imageUrl &&
            p.refType === item.refType,
        )
      ) {
        return prev;
      }
      return [...prev, item].slice(0, 6);
    });
    setPopoverOpen(false);
  };

  const handleRemoveIngredient = (index: number) => {
    setAttachedIngredients((prev) => prev.filter((_, i) => i !== index));
  };

  const handleUploadIngredientFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const ing = await createIngredient({
      name: newIngName.trim() || file.name.replace(/\.[^/.]+$/, ''),
      category: newIngCategory,
      promptNotes: newIngNotes.trim() || undefined,
      file,
    }).unwrap();

    handleAttachIngredientItem({
      refType: ing.category === 'style' ? 'STYLE' : 'CUSTOM',
      assetId: ing.id,
      imageUrl: ing.imageUrl,
      label: ing.name,
    });
    setNewIngName('');
    setNewIngNotes('');
    e.target.value = '';
  };

  const handleGenerateTakes = async () => {
    await generateTakes({
      sceneId: scene.id,
      projectId: project.id,
      prompt: prompt.trim(),
      count: takeCount,
      attachedIngredients,
      aspectRatio: project.aspectRatio,
    }).unwrap();
  };

  const handleSetTakeActive = async (take: SceneTake) => {
    await selectTake({
      sceneId: scene.id,
      projectId: project.id,
      takeId: take.id,
    }).unwrap();

    dispatch(
      updateVisualClip({
        sceneId: scene.id,
        mediaUrl: take.url,
        mediaType: take.mediaType,
        visualPrompt: take.prompt,
      }),
    );
  };

  const handleAttachCustomFile = async (file: File) => {
    const updated = await attachMedia({
      sceneId: scene.id,
      projectId: project.id,
      file,
    }).unwrap();

    if (updated.mediaUrl) {
      dispatch(
        updateVisualClip({
          sceneId: scene.id,
          mediaUrl: updated.mediaUrl,
          mediaType: updated.mediaType,
        }),
      );
    }
  };

  const handleDropFile = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleAttachCustomFile(file);
    }
  };

  const rawError = takesError ?? attachError;
  const errorMessage =
    rawError && typeof rawError === 'object' && 'data' in rawError
      ? ((rawError as { data?: { error?: { message?: string } } }).data?.error
          ?.message ?? 'Action failed')
      : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B120D]/80 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-[#E6EBE8] bg-[#F5F7F6] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E6EBE8] bg-white px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0D1710] text-[#22C55E]">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-[#111827]">
                  Flow Visual &amp; Ingredients Studio
                </h2>
                <span className="rounded-full bg-[#DCEADF] px-2.5 py-0.5 text-[10px] font-semibold text-[#15803D]">
                  Scene #{scene.orderIndex} · {project.aspectRatio}
                </span>
              </div>
              <p className="text-xs text-[#6B7280]">
                Attach reference ingredients, generate 1x–4x variations, or drop Google Flow MP4/image clips.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Visual Studio"
            className="rounded-full p-2 text-[#6B7280] transition hover:bg-[#F5F7F6] hover:text-[#111827]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {/* Prompt + Ingredients Bar (Dark Obsidian Flow Bar) */}
          <div className="relative rounded-2xl border border-white/10 bg-[#0C140F] p-4 text-white shadow-lg">
            {/* Attached Ingredient Chips */}
            {attachedIngredients.length > 0 && (
              <div className="mb-3 flex flex-wrap items-center gap-2">
                {attachedIngredients.map((ing, idx) => (
                  <span
                    key={`${ing.label}-${idx}`}
                    className="inline-flex items-center gap-2 rounded-full border border-[#22C55E]/35 bg-[#152019] py-1 pl-1.5 pr-2.5 text-[11px] font-medium text-white"
                  >
                    {ing.imageUrl ? (
                      <img
                        src={ing.imageUrl}
                        alt={ing.label}
                        className="h-5 w-5 rounded-full object-cover"
                      />
                    ) : (
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#22C55E]/20 text-[9px] text-[#22C55E]">
                        {ing.refType[0]}
                      </span>
                    )}
                    <span>{ing.label}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveIngredient(idx)}
                      className="rounded-full text-gray-400 hover:text-white"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <textarea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe the exact shot, lighting, camera angle, and action..."
              className="w-full resize-none rounded-xl border border-white/10 bg-[#121C16] p-3 text-xs text-white placeholder-gray-400 focus:border-[#22C55E] focus:outline-none"
            />

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              {/* Attach Reference Button + Variation Pills */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPopoverOpen((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                    popoverOpen
                      ? 'border-[#22C55E] bg-[#152019] text-[#22C55E]'
                      : 'border-white/15 bg-[#152019] text-white hover:border-[#22C55E]/60'
                  }`}
                >
                  <Paperclip className="h-3.5 w-3.5 text-[#22C55E]" />
                  Attach Reference
                </button>

                <div className="inline-flex rounded-full border border-white/10 bg-[#121C16] p-0.5">
                  {([1, 2, 4] as const).map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => setTakeCount(cnt)}
                      className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                        takeCount === cnt
                          ? 'bg-[#22C55E] text-[#0C140F]'
                          : 'text-gray-300 hover:text-white'
                      }`}
                    >
                      {cnt}x {cnt === 1 ? 'Take' : 'Takes'}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                disabled={isGeneratingTakes || !prompt.trim()}
                onClick={() => void handleGenerateTakes()}
                className="inline-flex items-center gap-2 rounded-full bg-[#22C55E] px-5 py-2 text-xs font-bold text-[#0C140F] shadow-[0_0_20px_rgba(34,197,94,0.35)] transition hover:bg-emerald-400 disabled:opacity-40"
              >
                {isGeneratingTakes ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                Generate {takeCount}x
              </button>
            </div>

            {/* Reference Picker Popover */}
            {popoverOpen && (
              <div className="mt-3 rounded-2xl border border-white/15 bg-[#121C16] p-4 shadow-2xl">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                  <div className="flex items-center gap-1.5">
                    {(
                      [
                        { id: 'characters', label: 'Character Vault', icon: Users },
                        { id: 'ingredients', label: 'Ingredients', icon: Layers },
                        { id: 'upload', label: 'Upload Image', icon: Upload },
                      ] as const
                    ).map((tab) => {
                      const Icon = tab.icon;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setPopoverTab(tab.id)}
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                            popoverTab === tab.id
                              ? 'bg-[#22C55E] text-[#0C140F]'
                              : 'bg-white/5 text-gray-300 hover:bg-white/10'
                          }`}
                        >
                          <Icon className="h-3 w-3" />
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => setPopoverOpen(false)}
                    className="text-xs text-gray-400 hover:text-white"
                  >
                    Close
                  </button>
                </div>

                {popoverTab === 'characters' && (
                  <div className="grid max-h-44 grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2">
                    {vaultCharacters.length === 0 ? (
                      <p className="col-span-2 py-4 text-center text-xs text-gray-400">
                        No characters in Vault yet. Create one in Brand &amp; Characters.
                      </p>
                    ) : (
                      vaultCharacters.map((char) => (
                        <button
                          key={char.id}
                          type="button"
                          onClick={() =>
                            handleAttachIngredientItem({
                              refType: 'CHARACTER',
                              assetId: char.id,
                              imageUrl: char.previewImageUrl ?? '',
                              label: char.name,
                            })
                          }
                          className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-[#0C140F] p-2 text-left transition hover:border-[#22C55E]"
                        >
                          {char.previewImageUrl ? (
                            <img
                              src={char.previewImageUrl}
                              alt={char.name}
                              className="h-9 w-9 shrink-0 rounded-lg object-cover"
                            />
                          ) : (
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#152019] text-[#22C55E]">
                              <Users className="h-4 w-4" />
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-white">
                              {char.name}
                            </p>
                            <p className="truncate text-[10px] text-gray-400">
                              Seed {char.defaultSeed}
                            </p>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                )}

                {popoverTab === 'ingredients' && (
                  <div className="grid max-h-44 grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2">
                    {vaultIngredients.length === 0 ? (
                      <p className="col-span-2 py-4 text-center text-xs text-gray-400">
                        No saved ingredients yet. Upload one in the next tab!
                      </p>
                    ) : (
                      vaultIngredients.map((ing) => (
                        <div
                          key={ing.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0C140F] p-2"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              handleAttachIngredientItem({
                                refType: ing.category === 'style' ? 'STYLE' : 'CUSTOM',
                                assetId: ing.id,
                                imageUrl: ing.imageUrl,
                                label: ing.name,
                              })
                            }
                            className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                          >
                            <img
                              src={ing.imageUrl}
                              alt={ing.name}
                              className="h-9 w-9 shrink-0 rounded-lg object-cover"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-white">
                                {ing.name}
                              </p>
                              <p className="truncate text-[10px] uppercase text-[#22C55E]">
                                {ing.category}
                              </p>
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteIngredient(ing.id)}
                            aria-label={`Delete ${ing.name}`}
                            className="rounded p-1 text-gray-400 hover:text-[#EF4444]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {popoverTab === 'upload' && (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        value={newIngName}
                        onChange={(e) => setNewIngName(e.target.value)}
                        placeholder="Reference name (e.g., Cyberpunk Jacket)"
                        className="rounded-xl border border-white/10 bg-[#0C140F] px-3 py-2 text-xs text-white placeholder-gray-500 focus:border-[#22C55E] focus:outline-none"
                      />
                      <select
                        value={newIngCategory}
                        onChange={(e) =>
                          setNewIngCategory(e.target.value as IngredientCategory)
                        }
                        className="rounded-xl border border-white/10 bg-[#0C140F] px-3 py-2 text-xs text-white focus:border-[#22C55E] focus:outline-none"
                      >
                        {INGREDIENT_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            Category: {cat}
                          </option>
                        ))}
                      </select>
                    </div>
                    <input
                      type="text"
                      value={newIngNotes}
                      onChange={(e) => setNewIngNotes(e.target.value)}
                      placeholder="Optional prompt notes (e.g., neon emerald stitching, metallic chrome)"
                      className="w-full rounded-xl border border-white/10 bg-[#0C140F] px-3 py-2 text-xs text-white placeholder-gray-500 focus:border-[#22C55E] focus:outline-none"
                    />
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#22C55E] px-4 py-2 text-xs font-bold text-[#0C140F] hover:bg-emerald-400">
                      {isUploadingIngredient ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Plus className="h-3.5 w-3.5" />
                      )}
                      Upload &amp; Attach Image
                      <input
                        type="file"
                        accept=".png,.jpg,.jpeg,.webp"
                        disabled={isUploadingIngredient}
                        onChange={(e) => void handleUploadIngredientFile(e)}
                        className="hidden"
                      />
                    </label>
                  </div>
                )}
              </div>
            )}
          </div>

          {errorMessage && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-[#EF4444]">
              {errorMessage}
            </p>
          )}

          {/* Hybrid Media Dropzone (Flow MP4 / WebM / Image) */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragOver(true);
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={handleDropFile}
            className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-dashed p-4 transition ${
              isDragOver
                ? 'border-[#22C55E] bg-[#DCEADF]'
                : 'border-[#C8DEC9] bg-white'
            }`}
          >
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#DCEADF] text-[#15803D]">
                <Film className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-semibold text-[#111827]">
                  Drop External Google Flow MP4 / WebM or Image
                </p>
                <p className="text-[11px] text-[#6B7280]">
                  Uploads directly as a scene take and activates hybrid Remotion playback.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setAssetPickerOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E6EBE8] bg-[#F5F7F6] px-3.5 py-2 text-xs font-semibold text-[#111827] hover:border-[#22C55E]"
              >
                <FolderOpen className="h-3.5 w-3.5 text-[#15803D]" />
                Vault Assets
              </button>

              <button
                type="button"
                onClick={() => setVideoCrawlerOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#C8DEC9] bg-[#DCEADF] px-3.5 py-2 text-xs font-semibold text-[#15803D] hover:bg-[#cde0d1]"
              >
                <Globe className="h-3.5 w-3.5" />
                Free Video / MP4
              </button>

              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#0F1712] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1C2A21]">
                {isAttachingMedia ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#22C55E]" />
                ) : (
                  <Upload className="h-3.5 w-3.5 text-[#22C55E]" />
                )}
                Upload Clip / Image
                <input
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp,.mp4,.webm"
                  disabled={isAttachingMedia}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleAttachCustomFile(file);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {/* Takes Filmstrip Grid */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#111827]">
                Takes Filmstrip ({takes.length})
              </h3>
              <span className="text-xs text-[#6B7280]">
                Switch variations anytime without losing previous renders
              </span>
            </div>

            {takes.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#E6EBE8] bg-white p-8 text-center text-xs text-[#6B7280]">
                <ImageIcon className="mx-auto mb-2 h-6 w-6 text-[#15803D]" />
                No takes saved for Scene #{scene.orderIndex} yet. Generate variations or upload a clip above!
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {takes.map((take) => {
                  const isActive = scene.mediaUrl === take.url;
                  return (
                    <div
                      key={take.id}
                      className={`group overflow-hidden rounded-2xl border bg-white shadow-sm transition ${
                        isActive
                          ? 'border-[#22C55E] ring-2 ring-[#22C55E]/35'
                          : 'border-[#E6EBE8] hover:border-gray-300'
                      }`}
                    >
                      <div className="relative aspect-video overflow-hidden bg-[#0C140F]">
                        {take.mediaType === 'video' ? (
                          <video
                            src={take.url}
                            muted
                            loop
                            playsInline
                            onMouseEnter={(e) => void e.currentTarget.play()}
                            onMouseLeave={(e) => e.currentTarget.pause()}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <img
                            src={take.url}
                            alt={`Take ${take.id}`}
                            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                          />
                        )}

                        <span className="absolute left-2.5 top-2.5 rounded-full bg-[#0C140F]/85 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                          {take.mediaType === 'video' ? 'MP4/Video' : `Seed ${take.seed}`}
                        </span>

                        {isActive && (
                          <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-[#22C55E] px-2.5 py-0.5 text-[10px] font-bold text-[#0C140F]">
                            <Check className="h-3 w-3" />
                            Active
                          </span>
                        )}
                      </div>

                      <div className="space-y-2.5 p-3">
                        <p className="line-clamp-2 text-[11px] text-[#6B7280]">
                          {take.prompt || 'Custom uploaded take'}
                        </p>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isActive || isSelectingTake}
                            onClick={() => void handleSetTakeActive(take)}
                            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${
                              isActive
                                ? 'bg-[#DCEADF] text-[#15803D]'
                                : 'bg-[#0F1712] text-white hover:bg-[#1C2A21]'
                            }`}
                          >
                            {isActive ? (
                              <>
                                <Check className="h-3 w-3" />
                                Active on Timeline
                              </>
                            ) : (
                              'Set Active on Timeline'
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              void deleteTake({
                                sceneId: scene.id,
                                projectId: project.id,
                                takeId: take.id,
                              })
                            }
                            title="Delete take"
                            className="rounded-full border border-[#E6EBE8] bg-[#F5F7F6] p-1.5 text-[#EF4444] hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      <AssetPickerModal
        open={assetPickerOpen}
        title={`Pick Media Asset for Scene #${scene.orderIndex}`}
        allowedCategories={['image', 'video']}
        onSelect={async (asset) => {
          const mediaType = asset.category === 'video' ? 'video' : 'image';
          await assignMedia({
            sceneId: scene.id,
            projectId: project.id,
            mediaUrl: asset.mediaUrl,
            mediaType,
            label: asset.name,
          }).unwrap();
          dispatch(
            updateVisualClip({
              sceneId: scene.id,
              mediaUrl: asset.mediaUrl,
              mediaType,
            }),
          );
          setAssetPickerOpen(false);
        }}
        onClose={() => setAssetPickerOpen(false)}
      />

      <VideoCrawlerModal
        open={videoCrawlerOpen}
        sceneId={scene.id}
        projectId={project.id}
        aspectRatio={project.aspectRatio}
        initialQuery={prompt || scene.narrationText}
        onClose={() => setVideoCrawlerOpen(false)}
      />
    </div>
  );
}
