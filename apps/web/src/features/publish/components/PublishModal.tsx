import {
  PUBLISH_PLATFORMS,
  ProjectDTO,
  PublishPlatform,
  YOUTUBE_PRIVACY_STATUSES,
  YoutubePrivacyStatus,
} from '@studio/shared-types';
import { Calendar, Send, X } from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import {
  useGetSocialAccountsQuery,
  usePublishProjectMutation,
} from '../publishApi';

interface PublishModalProps {
  project: ProjectDTO;
  isOpen: boolean;
  onClose: () => void;
}

export function PublishModal({ project, isOpen, onClose }: PublishModalProps) {
  const { data: accounts = [] } = useGetSocialAccountsQuery();
  const [publishProject, { isLoading, error }] = usePublishProjectMutation();

  const [captionTitle, setCaptionTitle] = useState(
    project.suggestedMetadata?.title ?? project.title,
  );
  const [description, setDescription] = useState(
    project.suggestedMetadata?.description ?? '',
  );
  const [hashtagsText, setHashtagsText] = useState(
    (project.suggestedMetadata?.hashtags ?? ['#shorts', '#ai']).join(' '),
  );
  const [selectedPlatforms, setSelectedPlatforms] = useState<PublishPlatform[]>([]);
  const [privacyStatus, setPrivacyStatus] = useState<YoutubePrivacyStatus>('public');
  const [publishMode, setPublishMode] = useState<'now' | 'schedule'>('now');
  const [scheduledLocal, setScheduledLocal] = useState('');

  const connectedByPlatform = useMemo(() => {
    const map: Partial<Record<PublishPlatform, string>> = {};
    for (const acc of accounts) {
      if (acc.isConnected && !map[acc.platform]) {
        map[acc.platform] = acc.accountName;
      }
    }
    return map;
  }, [accounts]);

  if (!isOpen) return null;

  const togglePlatform = (platform: PublishPlatform) => {
    setSelectedPlatforms((prev) =>
      prev.includes(platform)
        ? prev.filter((p) => p !== platform)
        : [...prev, platform],
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (selectedPlatforms.length === 0) return;

    const hashtags = hashtagsText
      .split(/[\s,]+/)
      .map((tag) => tag.trim())
      .filter(Boolean)
      .map((tag) => (tag.startsWith('#') ? tag : `#${tag}`));

    const scheduledAt =
      publishMode === 'schedule' && scheduledLocal
        ? new Date(scheduledLocal).toISOString()
        : null;

    try {
      await publishProject({
        projectId: project.id,
        body: {
          platforms: selectedPlatforms,
          captionTitle: captionTitle.trim(),
          description: description.trim(),
          hashtags,
          privacyStatus,
          scheduledAt,
        },
      }).unwrap();
      onClose();
    } catch {
      // Error displayed inline
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B120D]/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xl rounded-2xl border border-[#E6EBE8] bg-white p-6 shadow-2xl">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-[#111827]">
              Publish &amp; Schedule Video
            </h2>
            <p className="text-xs text-[#6B7280]">
              Review metadata and select connected platforms.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-[#6B7280] transition hover:bg-[#F5F7F6] hover:text-[#111827]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
              Target Platforms
            </label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {PUBLISH_PLATFORMS.map((platform) => {
                const accountName = connectedByPlatform[platform];
                const isConnected = Boolean(accountName);
                const isChecked = selectedPlatforms.includes(platform);

                return (
                  <label
                    key={platform}
                    title={
                      isConnected
                        ? `Connected as ${accountName}`
                        : 'Connect this account in Settings first'
                    }
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs transition ${
                      !isConnected
                        ? 'cursor-not-allowed border-[#E6EBE8] bg-[#F5F7F6] text-gray-400'
                        : isChecked
                          ? 'cursor-pointer border-[#22C55E] bg-[#DCEADF] text-[#15803D]'
                          : 'cursor-pointer border-[#E6EBE8] bg-white text-[#111827] hover:border-gray-300'
                    }`}
                  >
                    <input
                      type="checkbox"
                      disabled={!isConnected}
                      checked={isChecked}
                      onChange={() => togglePlatform(platform)}
                      className="accent-[#22C55E]"
                    />
                    <div className="min-w-0">
                      <p className="font-semibold">{platform}</p>
                      <p className="truncate text-[10px] opacity-80">
                        {accountName ?? 'Not connected'}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
              Caption Title
            </label>
            <input
              type="text"
              required
              maxLength={150}
              value={captionTitle}
              onChange={(e) => setCaptionTitle(e.target.value)}
              className="w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-3 py-2 text-xs text-[#111827] focus:border-[#22C55E] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
              Description
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-3 py-2 text-xs text-[#111827] focus:border-[#22C55E] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                Hashtags
              </label>
              <input
                type="text"
                value={hashtagsText}
                onChange={(e) => setHashtagsText(e.target.value)}
                placeholder="#shorts #ai #story"
                className="w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-3 py-2 text-xs text-[#111827] focus:border-[#22C55E] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                YouTube Visibility
              </label>
              <select
                value={privacyStatus}
                onChange={(e) => setPrivacyStatus(e.target.value as YoutubePrivacyStatus)}
                className="w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-3 py-2 text-xs text-[#111827] focus:border-[#22C55E] focus:bg-white focus:outline-none"
              >
                {YOUTUBE_PRIVACY_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] p-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPublishMode('now')}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold transition ${
                  publishMode === 'now'
                    ? 'bg-[#0F1712] text-white'
                    : 'bg-white text-[#6B7280] hover:text-[#111827]'
                }`}
              >
                <Send className="h-3.5 w-3.5 text-[#22C55E]" />
                Publish Now
              </button>
              <button
                type="button"
                onClick={() => setPublishMode('schedule')}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold transition ${
                  publishMode === 'schedule'
                    ? 'bg-[#0F1712] text-white'
                    : 'bg-white text-[#6B7280] hover:text-[#111827]'
                }`}
              >
                <Calendar className="h-3.5 w-3.5 text-[#22C55E]" />
                Schedule
              </button>
            </div>

            {publishMode === 'schedule' && (
              <div className="mt-3">
                <label className="mb-1 block text-[11px] text-[#6B7280]">
                  Publish Date &amp; Time (Local Timezone)
                </label>
                <input
                  type="datetime-local"
                  required
                  value={scheduledLocal}
                  onChange={(e) => setScheduledLocal(e.target.value)}
                  className="w-full rounded-xl border border-[#E6EBE8] bg-white px-3 py-2 text-xs text-[#111827] focus:border-[#22C55E] focus:outline-none"
                />
              </div>
            )}
          </div>

          {error && (
            <div className="rounded-xl border border-[#EF4444]/40 bg-red-50 px-3 py-2 text-xs text-[#EF4444]">
              Failed to queue publish job. Verify account connections and metadata.
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-[#E6EBE8] bg-[#F5F7F6] px-4 py-2 text-xs font-semibold text-[#111827] hover:bg-gray-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading || selectedPlatforms.length === 0}
              className="inline-flex items-center gap-2 rounded-full bg-[#0F1712] px-5 py-2 text-xs font-semibold text-white transition hover:bg-[#1C2A21] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5 text-[#22C55E]" />
              {isLoading
                ? 'Queueing...'
                : publishMode === 'schedule'
                  ? 'Schedule Publish'
                  : 'Publish Now'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
