import { MediaAssetCategory, MediaAssetDTO } from '@studio/shared-types';
import {
  Check,
  Film,
  Image as ImageIcon,
  Loader2,
  Music,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ChangeEvent, useMemo, useState } from 'react';
import { useAppDispatch } from '@/app/store';
import {
  useDeleteMediaAssetMutation,
  useGetMediaAssetsQuery,
  useUploadMediaAssetsMutation,
} from '@/features/vault/vaultApi';
import { pushToast } from '@/shared/ui/toastSlice';

interface AssetPickerModalProps {
  open: boolean;
  title?: string;
  allowedCategories?: MediaAssetCategory[];
  onSelect: (asset: MediaAssetDTO) => void | Promise<void>;
  onClose: () => void;
}

export function AssetPickerModal({
  open,
  title = 'Pick or Upload Local Asset',
  allowedCategories = ['image', 'video', 'audio'],
  onSelect,
  onClose,
}: AssetPickerModalProps) {
  const dispatch = useAppDispatch();
  const { data: assets = [], isLoading } = useGetMediaAssetsQuery(undefined, {
    skip: !open,
  });
  const [uploadAssets, { isLoading: isUploading }] = useUploadMediaAssetsMutation();
  const [deleteAsset] = useDeleteMediaAssetMutation();

  const [categoryFilter, setCategoryFilter] = useState<'all' | MediaAssetCategory>(
    allowedCategories.length === 1 ? allowedCategories[0]! : 'all',
  );
  const [search, setSearch] = useState('');

  const acceptMime = useMemo(() => {
    const parts: string[] = [];
    if (allowedCategories.includes('image')) {
      parts.push('image/png,image/jpeg,image/webp');
    }
    if (allowedCategories.includes('video')) {
      parts.push('video/mp4,video/webm');
    }
    if (allowedCategories.includes('audio')) {
      parts.push('audio/mpeg,audio/wav,audio/mp4,audio/ogg');
    }
    return parts.join(',');
  }, [allowedCategories]);

  const filteredAssets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assets.filter((a) => {
      if (!allowedCategories.includes(a.category)) return false;
      if (categoryFilter !== 'all' && a.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        a.name.toLowerCase().includes(q) ||
        a.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [assets, allowedCategories, categoryFilter, search]);

  if (!open) return null;

  const handleUploadFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    try {
      const uploaded = await uploadAssets({ files }).unwrap();
      dispatch(
        pushToast({
          title: `Uploaded ${uploaded.length} asset${uploaded.length > 1 ? 's' : ''}`,
          variant: 'success',
        }),
      );
      if (uploaded.length === 1 && uploaded[0] && allowedCategories.includes(uploaded[0].category)) {
        await onSelect(uploaded[0]);
      }
    } catch {
      dispatch(
        pushToast({
          title: 'Upload failed',
          message: 'Check file format and size limits.',
          variant: 'error',
        }),
      );
    }
  };

  const handleDelete = async (assetId: string) => {
    try {
      await deleteAsset(assetId).unwrap();
      dispatch(pushToast({ title: 'Asset deleted from library', variant: 'info' }));
    } catch {
      dispatch(pushToast({ title: 'Could not delete asset', variant: 'error' }));
    }
  };

  return (
    <div className="fixed inset-0 z-[75] flex items-center justify-center bg-[#0B120D]/80 p-4 backdrop-blur-sm">
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-[#E6EBE8] bg-white shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6EBE8] px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-[#111827]">{title}</h2>
            <p className="text-xs text-[#6B7280]">
              Choose from your saved Vault library or upload multiple local files directly.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#0F1712] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#1C2A21]">
              {isUploading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#22C55E]" />
              ) : (
                <Upload className="h-3.5 w-3.5 text-[#22C55E]" />
              )}
              <span>{isUploading ? 'Uploading...' : 'Upload Local Files'}</span>
              <input
                type="file"
                multiple
                accept={acceptMime}
                onChange={(e) => void handleUploadFiles(e)}
                className="hidden"
              />
            </label>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6EBE8] bg-[#F5F7F6] px-6 py-3">
          <div className="flex flex-wrap gap-1.5">
            {(['all', ...allowedCategories] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-full px-3 py-1 text-xs font-semibold capitalize transition ${
                  categoryFilter === cat
                    ? 'bg-[#0F1712] text-white'
                    : 'border border-[#E6EBE8] bg-white text-[#6B7280] hover:text-[#111827]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search uploaded assets..."
              className="w-full rounded-full border border-[#E6EBE8] bg-white py-1.5 pl-8 pr-3 text-xs text-[#111827] focus:border-[#22C55E] focus:outline-none"
            />
          </div>
        </div>

        {/* Grid */}
        <div className="flex-1 overflow-y-auto p-6">
          {isLoading ? (
            <div className="flex items-center justify-center py-12 text-xs text-[#6B7280]">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#22C55E]" />
              Loading your asset library...
            </div>
          ) : filteredAssets.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#E6EBE8] bg-[#F5F7F6] p-10 text-center">
              <Upload className="mx-auto h-7 w-7 text-[#15803D]" />
              <p className="mt-2 text-sm font-semibold text-[#111827]">
                No matching local assets yet
              </p>
              <p className="mt-1 text-xs text-[#6B7280]">
                Click &quot;Upload Local Files&quot; above to add images, videos, or audio tracks.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
              {filteredAssets.map((asset) => (
                <div
                  key={asset.id}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-[#E6EBE8] bg-white shadow-sm transition hover:border-[#22C55E]"
                >
                  <div className="relative aspect-video bg-[#0D1710]">
                    {asset.category === 'video' ? (
                      <video
                        src={asset.mediaUrl}
                        muted
                        loop
                        playsInline
                        controls
                        className="h-full w-full object-cover"
                      />
                    ) : asset.category === 'audio' ? (
                      <div className="flex h-full flex-col items-center justify-center gap-2 px-3">
                        <Music className="h-7 w-7 text-[#22C55E]" />
                        <audio controls src={asset.mediaUrl} className="h-8 w-full" />
                      </div>
                    ) : (
                      <img
                        src={asset.mediaUrl}
                        alt={asset.name}
                        className="h-full w-full object-cover"
                      />
                    )}
                    <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-[#0D1710]/85 px-2 py-0.5 text-[10px] font-semibold uppercase text-[#22C55E] backdrop-blur-sm">
                      {asset.category === 'video' ? (
                        <Film className="h-2.5 w-2.5" />
                      ) : asset.category === 'audio' ? (
                        <Music className="h-2.5 w-2.5" />
                      ) : (
                        <ImageIcon className="h-2.5 w-2.5" />
                      )}
                      {asset.category}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 p-3">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[#111827]">
                        {asset.name}
                      </p>
                      <p className="text-[10px] text-[#6B7280]">
                        {Math.max(1, Math.round(asset.fileSizeBytes / 1024))} KB
                      </p>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void handleDelete(asset.id)}
                        title="Delete asset"
                        className="rounded-full p-1.5 text-gray-400 hover:bg-red-50 hover:text-[#EF4444]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void onSelect(asset)}
                        className="inline-flex items-center gap-1 rounded-full bg-[#22C55E] px-3 py-1.5 text-[11px] font-semibold text-[#0C140F] hover:bg-emerald-400"
                      >
                        <Check className="h-3 w-3" />
                        Use
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
