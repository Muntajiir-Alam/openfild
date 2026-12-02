import { ProjectDTO, PublishLogDTO } from '@studio/shared-types';
import {
  Clock,
  ExternalLink,
  Loader2,
  RefreshCw,
  Send,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { useAppDispatch } from '@/app/store';
import { ConfirmModal } from '@/shared/ui/ConfirmModal';
import { pushToast } from '@/shared/ui/toastSlice';
import {
  useDeletePublishLogMutation,
  useGetProjectPublishLogsQuery,
  useRetryPublishLogMutation,
} from '../publishApi';
import { PublishModal } from './PublishModal';

interface PublishQueueProps {
  project: ProjectDTO;
  initialLogs: PublishLogDTO[];
}

const STATUS_BADGE_CLASS: Record<PublishLogDTO['status'], string> = {
  PENDING: 'bg-gray-100 text-gray-700 border-[#E6EBE8]',
  SCHEDULED: 'bg-[#FEF3C7] text-[#92400E] border-amber-200',
  UPLOADING: 'bg-[#DCEADF] text-[#15803D] border-[#C8DEC9]',
  PUBLISHED: 'bg-[#22C55E]/15 text-[#15803D] border-[#22C55E]/30',
  FAILED: 'bg-red-50 text-[#EF4444] border-red-200',
};

export function PublishQueue({ project, initialLogs }: PublishQueueProps) {
  const dispatch = useAppDispatch();
  const { data: queriedLogs } = useGetProjectPublishLogsQuery(project.id);
  const [retryPublishLog, { isLoading: isRetrying }] = useRetryPublishLogMutation();
  const [deletePublishLog, { isLoading: isDeletingLog }] =
    useDeletePublishLogMutation();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [pendingDeleteLogId, setPendingDeleteLogId] = useState<string | null>(null);

  const logs = queriedLogs ?? initialLogs;
  const canPublish = project.status === 'DONE' && Boolean(project.finalVideoUrl);

  return (
    <div className="rounded-2xl border border-[#E6EBE8] bg-white p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-[#111827]">
            Multi-Platform Distribution &amp; Publish Queue
          </h3>
          <p className="text-xs text-[#6B7280]">
            Publish immediately or schedule delayed uploads across YouTube, Instagram, and Facebook.
          </p>
        </div>

        <button
          type="button"
          disabled={!canPublish}
          title={
            canPublish
              ? 'Open multi-platform publish modal'
              : 'Render the final MP4 video first to unlock publishing'
          }
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-full bg-[#0F1712] px-5 py-2 text-xs font-semibold text-white transition hover:bg-[#1C2A21] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Send className="h-3.5 w-3.5 text-[#22C55E]" />
          Publish / Schedule
        </button>
      </div>

      {logs.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[#E6EBE8] bg-[#F5F7F6] p-4 text-center text-xs text-[#6B7280]">
          {canPublish
            ? 'No publish jobs queued yet. Click "Publish / Schedule" to distribute your video.'
            : 'Render the final MP4 to enable multi-platform publishing.'}
        </p>
      ) : (
        <div className="space-y-2.5">
          {logs.map((log) => (
            <div
              key={log.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-4 py-3 text-xs"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#0D1710] px-2.5 py-0.5 text-[10px] font-bold text-white">
                    {log.platform}
                  </span>
                  <span className="truncate font-semibold text-[#111827]">
                    {log.captionTitle}
                  </span>
                  {log.scheduledAt && log.status === 'SCHEDULED' && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#92400E]">
                      <Clock className="h-3 w-3" />
                      {new Date(log.scheduledAt).toLocaleString()}
                    </span>
                  )}
                </div>

                {log.errorMessage && (
                  <p className="mt-1 text-[11px] text-[#EF4444]">{log.errorMessage}</p>
                )}
              </div>

              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_BADGE_CLASS[log.status]}`}
                >
                  {log.status === 'UPLOADING' && (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  )}
                  {log.status === 'UPLOADING'
                    ? 'Uploading...'
                    : log.status === 'SCHEDULED'
                      ? 'Scheduled'
                      : log.status === 'PUBLISHED'
                        ? 'Published'
                        : log.status === 'FAILED'
                          ? 'Failed'
                          : 'Pending'}
                </span>

                {log.status === 'PUBLISHED' && log.videoUrl && (
                  <a
                    href={log.videoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-full bg-[#DCEADF] px-3 py-1 text-[11px] font-semibold text-[#15803D] hover:bg-[#cde0d1]"
                  >
                    View Live
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}

                {log.status === 'FAILED' && (
                  <button
                    type="button"
                    disabled={isRetrying}
                    onClick={() =>
                      void retryPublishLog({
                        logId: log.id,
                        projectId: project.id,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-full border border-[#EF4444]/30 bg-red-50 px-3 py-1 text-[11px] font-semibold text-[#EF4444] hover:bg-red-100 disabled:opacity-50"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Retry
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setPendingDeleteLogId(log.id)}
                  title="Delete publish log"
                  className="rounded-full p-1.5 text-gray-400 hover:bg-red-50 hover:text-[#EF4444]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <PublishModal
        project={project}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
      />

      <ConfirmModal
        open={Boolean(pendingDeleteLogId)}
        title="Delete Publish Log?"
        description="Remove this publish entry from the queue log?"
        isLoading={isDeletingLog}
        onCancel={() => setPendingDeleteLogId(null)}
        onConfirm={async () => {
          if (!pendingDeleteLogId) return;
          await deletePublishLog({
            logId: pendingDeleteLogId,
            projectId: project.id,
          }).unwrap();
          dispatch(pushToast({ title: 'Publish log removed', variant: 'info' }));
          setPendingDeleteLogId(null);
        }}
      />
    </div>
  );
}
