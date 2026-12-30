import { useAutoAnimate } from '@formkit/auto-animate/react';
import {
  ArrowCounterClockwise,
  DownloadSimple,
  Eye,
  FileArchive,
  FileCode,
  FileDoc,
  FilePdf,
  FilmSlate,
  Image as ImageIcon,
  MusicNotes,
  Stack,
  Trash,
} from '@phosphor-icons/react';
import * as React from 'react';
import { Button } from '@/components/ui/Button';
import { resolvePreviewKind } from '@/features/files/FilePreviewDialog';
import { useI18n } from '@/lib/i18n';
import type { FileItem, TransferProgress } from '@/lib/types';
import { formatBytes, formatSpeed, getFileExtension } from '@/lib/utils';

export interface TransferQueueCardProps {
  activeTransfers: TransferProgress[];
  files: FileItem[];
  onCancelTransfer: (transfer: TransferProgress) => void;
  onRemoveFile: (file: FileItem) => void;
  removingId: string | null;
  removedFiles?: FileItem[];
  onPreviewFile?: (file: FileItem) => void;
  onRestoreFile?: (file: FileItem) => void;
  restoringId?: string | null;
}

function FileBadge({ file }: { file: FileItem }) {
  const [imgFailed, setImgFailed] = React.useState(false);
  const ext = getFileExtension(file.name);

  if (file.isImage && !imgFailed && file.size <= 20 * 1024 * 1024) {
    return (
      <img
        src={`/api/files/${encodeURIComponent(file.id)}/preview`}
        alt=""
        width={48}
        height={48}
        onError={() => setImgFailed(true)}
        className="h-[48px] w-[48px] shrink-0 rounded-[12px] border border-[var(--border-subtle)] object-cover bg-[var(--bg-inset)]"
      />
    );
  }

  if (ext === 'pdf') {
    return (
      <div className="flex h-[48px] w-[48px] shrink-0 items-center justify-center rounded-[12px] bg-[#FEE2E2] text-[#DC2626] dark:bg-[#451A1A] dark:text-[#F87171]">
        <FilePdf size={26} weight="fill" aria-hidden="true" />
      </div>
    );
  }
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'heic', 'heif', 'svg'].includes(ext)) {
    return (
      <div className="flex h-[48px] w-[48px] shrink-0 items-center justify-center rounded-[12px] bg-[#DCFCE7] text-[#16A34A] dark:bg-[#143321] dark:text-[#4ADE80]">
        <ImageIcon size={26} weight="fill" aria-hidden="true" />
      </div>
    );
  }
  if (['mp4', 'mov', 'mkv', 'webm', 'avi', 'm4v', 'ogv'].includes(ext)) {
    return (
      <div className="flex h-[48px] w-[48px] shrink-0 items-center justify-center rounded-[12px] bg-[var(--accent-signal-soft)] text-[var(--accent-signal)]">
        <FilmSlate size={26} weight="fill" aria-hidden="true" />
      </div>
    );
  }
  if (['mp3', 'wav', 'ogg', 'oga', 'm4a', 'aac', 'flac', 'opus', 'weba'].includes(ext)) {
    return (
      <div className="flex h-[48px] w-[48px] shrink-0 items-center justify-center rounded-[12px] bg-[var(--accent-signal-soft)] text-[var(--accent-signal)]">
        <MusicNotes size={26} weight="fill" aria-hidden="true" />
      </div>
    );
  }
  if (['zip', 'tar', 'gz', '7z', 'rar'].includes(ext)) {
    return (
      <div className="flex h-[48px] w-[48px] shrink-0 items-center justify-center rounded-[12px] bg-[#FEF3C7] text-[#D97706] dark:bg-[#3A2B11] dark:text-[#FBBF24]">
        <FileArchive size={26} weight="fill" aria-hidden="true" />
      </div>
    );
  }
  if (['ts', 'tsx', 'js', 'go', 'py', 'json', 'md', 'html', 'css'].includes(ext)) {
    return (
      <div className="flex h-[48px] w-[48px] shrink-0 items-center justify-center rounded-[12px] bg-[var(--bg-inset)] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
        <FileCode size={26} weight="duotone" aria-hidden="true" />
      </div>
    );
  }

  return (
    <div className="flex h-[48px] w-[48px] shrink-0 items-center justify-center rounded-[12px] bg-[var(--bg-inset)] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
      <FileDoc size={26} weight="duotone" aria-hidden="true" />
    </div>
  );
}

export function TransferQueueCard({
  activeTransfers,
  files,
  onCancelTransfer,
  onRemoveFile,
  removingId,
  removedFiles,
  onPreviewFile,
  onRestoreFile,
  restoringId,
}: TransferQueueCardProps) {
  const { dict } = useI18n();
  const [listRef] = useAutoAnimate<HTMLUListElement>({ duration: 200 });
  const totalCount = activeTransfers.length + files.length;
  const recentRemoved = removedFiles ? removedFiles.slice(0, 3) : [];

  return (
    <section className="card-panel overflow-hidden" aria-label={dict.queue.sectionAriaLabel}>
      <header className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-5 py-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          <Stack size={22} weight="fill" className="text-[var(--accent-signal)]" aria-hidden="true" />
          <h2 className="text-[17px] font-bold tracking-[-0.015em] text-[var(--text-primary)]">
            {dict.queue.title}
          </h2>
        </div>

        <div className="inline-flex items-center gap-2 text-[14px] text-[var(--text-secondary)] tabular-nums">
          <span>{dict.queue.entriesCount(totalCount)}</span>
          <span
            className="h-[7px] w-[7px] rounded-full"
            style={{
              backgroundColor:
                activeTransfers.length > 0 ? 'var(--accent-signal)' : 'var(--text-muted)',
            }}
            aria-hidden="true"
          />
        </div>
      </header>

      {totalCount === 0 ? (
        <div className="px-6 py-10 text-center">
          <p className="text-[15px] font-semibold text-[var(--text-primary)]">
            {dict.queue.emptyTitle}
          </p>
          <p className="mt-1 text-[14px] text-[var(--text-secondary)]">
            {dict.queue.emptyBody}
          </p>
        </div>
      ) : (
        <ul ref={listRef} className="divide-y divide-[var(--border-subtle)]">
          {activeTransfers.map((tr) => {
            const speed = formatSpeed(tr.speedBps);
            const pct = Math.max(0, Math.min(100, tr.percent));
            return (
              <li
                key={`tr-${tr.id}`}
                className="flex flex-col gap-3.5 px-5 py-4.5 sm:flex-row sm:items-center sm:justify-between sm:gap-5 sm:px-6"
              >
                <div className="flex items-center gap-3.5 min-w-0 sm:w-[44%]">
                  <div className="flex h-[48px] w-[48px] shrink-0 items-center justify-center rounded-[12px] bg-[var(--accent-signal-soft)] text-[var(--accent-signal)]">
                    <FilmSlate size={24} weight="duotone" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[16px] font-semibold text-[var(--text-primary)]">
                      {tr.name}
                    </p>
                    <p className="mt-0.5 truncate text-[13.5px] text-[var(--text-secondary)] tabular-nums">
                      {tr.size > 0 ? `${formatBytes(tr.size)} · ` : ''}
                      {pct}% · {speed.value} {speed.unit} · {dict.queue.timeLeftFromSeconds(tr.etaSeconds)}
                    </p>
                  </div>
                </div>

                <div className="flex flex-1 items-center gap-4 sm:justify-end">
                  <div
                    className="h-[8px] flex-1 max-w-[260px] overflow-hidden rounded-full bg-[var(--progress-track)]"
                    role="progressbar"
                    aria-valuenow={pct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={dict.queue.progressAriaLabel(tr.name)}
                  >
                    <div
                      className="h-full rounded-full bg-[var(--accent-signal-bar)] transition-[width] duration-150"
                      style={{ width: `${Math.max(4, pct)}%` }}
                    />
                  </div>
                  <Button
                    variant="secondary"
                    size="md"
                    onClick={() => onCancelTransfer(tr)}
                    className="h-[40px] shrink-0"
                  >
                    {dict.queue.cancel}
                  </Button>
                </div>
              </li>
            );
          })}

          {files.map((file) => {
            const canPreview = Boolean(onPreviewFile && resolvePreviewKind(file) !== 'none');

            return (
              <li
                key={file.id}
                className="flex flex-col gap-3.5 px-5 py-4.5 sm:flex-row sm:items-center sm:justify-between sm:gap-5 sm:px-6"
              >
                {canPreview ? (
                  <button
                    type="button"
                    onClick={() => onPreviewFile?.(file)}
                    aria-label={dict.queue.previewAriaLabel(file.name)}
                    className="group flex min-w-0 flex-1 items-center gap-3.5 rounded-[12px] text-left transition-colors"
                  >
                    <div className="shrink-0 transition-transform duration-150 group-hover:scale-[1.04] group-active:scale-[0.98]">
                      <FileBadge file={file} />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-[16px] font-semibold text-[var(--text-primary)] underline-offset-2 group-hover:text-[var(--accent-signal)] group-hover:underline">
                        {file.name}
                      </p>
                      <p className="mt-0.5 truncate text-[13.5px] text-[var(--text-secondary)] tabular-nums">
                        {formatBytes(file.size)} · {file.savedTo}
                      </p>
                    </div>
                  </button>
                ) : (
                  <div className="flex min-w-0 items-center gap-3.5">
                    <FileBadge file={file} />
                    <div className="min-w-0">
                      <p className="truncate text-[16px] font-semibold text-[var(--text-primary)]">
                        {file.name}
                      </p>
                      <p className="mt-0.5 truncate text-[13.5px] text-[var(--text-secondary)] tabular-nums">
                        {formatBytes(file.size)} · {file.savedTo}
                      </p>
                    </div>
                  </div>
                )}

                <div className="flex shrink-0 flex-wrap items-center justify-end gap-2.5 self-end sm:self-center">
                  {canPreview && (
                    <Button
                      variant="secondary"
                      size="md"
                      className="h-[40px] px-3.5 text-[14px]"
                      onClick={() => onPreviewFile?.(file)}
                    >
                      <Eye size={17} weight="bold" aria-hidden="true" />
                      {dict.queue.preview}
                    </Button>
                  )}
                  <a
                    href={`/api/files/${encodeURIComponent(file.id)}/download`}
                    download={file.name}
                    className="inline-flex h-[40px] items-center justify-center gap-2 rounded-[11px] border border-[var(--border-control)] bg-[var(--bg-surface)] px-4 text-[14px] font-medium text-[var(--text-primary)] shadow-[var(--shadow-control)] transition-colors hover:bg-[var(--bg-inset)] hover:border-[var(--border-dashed)] active:scale-[0.99]"
                  >
                    <DownloadSimple size={17} weight="bold" aria-hidden="true" />
                    {dict.queue.download}
                  </a>
                  <Button
                    variant="destructive"
                    size="md"
                    className="h-[40px] px-4 text-[14px]"
                    loading={removingId === file.id}
                    onClick={() => onRemoveFile(file)}
                  >
                    <Trash
                      size={17}
                      weight="regular"
                      className="text-[var(--status-danger)]"
                      aria-hidden="true"
                    />
                    {dict.queue.remove}
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {recentRemoved.length > 0 && onRestoreFile && (
        <div
          className="border-t border-[var(--border-subtle)] bg-[var(--bg-inset)] px-5 py-3.5 sm:px-6"
          aria-label={dict.queue.recentlyRemovedAriaLabel}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-semibold text-[var(--text-secondary)]">
              {dict.queue.recentlyRemoved}
            </span>
            {removedFiles && removedFiles.length > 3 && (
              <span className="text-[12px] text-[var(--text-muted)] tabular-nums">
                {dict.queue.showingRemovedOf(recentRemoved.length, removedFiles.length)}
              </span>
            )}
          </div>

          <ul className="mt-2.5 space-y-2">
            {recentRemoved.map((removed) => {
              const isRestoring = restoringId === removed.id;
              return (
                <li
                  key={`removed-${removed.id}`}
                  className="flex items-center justify-between gap-3 rounded-[11px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 shadow-[var(--shadow-card)]"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Trash
                      size={15}
                      weight="regular"
                      className="shrink-0 text-[var(--text-muted)]"
                      aria-hidden="true"
                    />
                    <span
                      title={removed.name}
                      className="truncate text-[13.5px] font-medium text-[var(--text-primary)]"
                    >
                      {removed.name}
                    </span>
                    <span className="shrink-0 text-[12px] text-[var(--text-muted)] tabular-nums">
                      {formatBytes(removed.size)}
                    </span>
                  </div>

                  <Button
                    variant="secondary"
                    size="sm"
                    className="h-[34px] shrink-0 px-3 text-[13px]"
                    loading={isRestoring}
                    disabled={Boolean(restoringId && !isRestoring)}
                    aria-label={dict.queue.undoRemovalAriaLabel(removed.name)}
                    onClick={() => onRestoreFile(removed)}
                  >
                    {!isRestoring && (
                      <ArrowCounterClockwise size={14} weight="bold" aria-hidden="true" />
                    )}
                    {dict.queue.undo}
                  </Button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
