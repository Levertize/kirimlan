import { Dialog } from '@base-ui/react/dialog';
import {
  ArrowSquareOut,
  Check,
  CircleNotch,
  Copy,
  DownloadSimple,
  FileArchive,
  FileCode,
  FileDoc,
  FilePdf,
  FilmSlate,
  Image as ImageIcon,
  MagnifyingGlassMinus,
  MagnifyingGlassPlus,
  MusicNotes,
  TextAlignLeft,
  WarningCircle,
  X,
} from '@phosphor-icons/react';
import * as React from 'react';
import { Button } from '@/components/ui/Button';
import { useI18n } from '@/lib/i18n';
import type { FileItem } from '@/lib/types';
import { cn, copyText, formatBytes, getFileExtension } from '@/lib/utils';

export type PreviewKind = 'image' | 'video' | 'audio' | 'pdf' | 'text' | 'none';

export type PreviewableFile = FileItem & { previewKind?: PreviewKind };

export interface FilePreviewDialogProps {
  file: PreviewableFile | null;
  onClose: () => void;
  onCopied?: () => void;
}

const VALID_PREVIEW_KINDS: ReadonlySet<PreviewKind> = new Set([
  'image',
  'video',
  'audio',
  'pdf',
  'text',
  'none',
]);

const IMAGE_EXTENSIONS = new Set([
  'png',
  'jpg',
  'jpeg',
  'gif',
  'webp',
  'avif',
  'bmp',
  'ico',
  'svg',
  'jfif',
]);

const VIDEO_EXTENSIONS = new Set(['mp4', 'm4v', 'webm', 'ogv', 'mov', 'mkv']);

const AUDIO_EXTENSIONS = new Set([
  'mp3',
  'wav',
  'ogg',
  'oga',
  'm4a',
  'aac',
  'flac',
  'opus',
  'weba',
]);

const TEXT_EXTENSIONS = new Set([
  'txt',
  'md',
  'markdown',
  'mdx',
  'json',
  'jsonc',
  'jsonl',
  'yaml',
  'yml',
  'toml',
  'ini',
  'cfg',
  'conf',
  'env',
  'log',
  'csv',
  'tsv',
  'xml',
  'html',
  'htm',
  'css',
  'scss',
  'sass',
  'less',
  'js',
  'jsx',
  'mjs',
  'cjs',
  'ts',
  'tsx',
  'mts',
  'cts',
  'go',
  'py',
  'rb',
  'rs',
  'java',
  'kt',
  'kts',
  'c',
  'h',
  'cpp',
  'hpp',
  'cc',
  'cs',
  'php',
  'swift',
  'sh',
  'bash',
  'zsh',
  'fish',
  'ps1',
  'bat',
  'cmd',
  'sql',
  'graphql',
  'gql',
  'vue',
  'svelte',
  'astro',
  'prisma',
  'proto',
  'tf',
  'hcl',
  'r',
  'lua',
  'pl',
  'ex',
  'exs',
  'erl',
  'clj',
  'scala',
  'dart',
  'zig',
  'nim',
  'diff',
  'patch',
  'gitignore',
  'editorconfig',
]);

const TEXT_FILENAMES = new Set([
  'dockerfile',
  'makefile',
  'readme',
  'license',
  'procfile',
  '.gitignore',
  '.env',
  '.npmrc',
  '.editorconfig',
]);

const TEXT_MIMES = new Set([
  'application/json',
  'application/xml',
  'application/javascript',
  'application/x-javascript',
  'application/typescript',
  'application/yaml',
  'application/x-yaml',
  'application/toml',
  'application/x-sh',
  'application/sql',
  'application/graphql',
]);

export function resolvePreviewKind(file: PreviewableFile): PreviewKind {
  if (file.previewKind && VALID_PREVIEW_KINDS.has(file.previewKind)) {
    return file.previewKind;
  }

  const mime = (file.mimeType || '').split(';')[0].trim().toLowerCase();
  const ext = getFileExtension(file.name);
  const lowerName = file.name.trim().toLowerCase();

  if (file.isImage || mime.startsWith('image/') || IMAGE_EXTENSIONS.has(ext)) {
    return 'image';
  }
  if (mime.startsWith('video/') || VIDEO_EXTENSIONS.has(ext)) {
    return 'video';
  }
  if (mime.startsWith('audio/') || AUDIO_EXTENSIONS.has(ext)) {
    return 'audio';
  }
  if (mime === 'application/pdf' || ext === 'pdf') {
    return 'pdf';
  }
  if (
    mime.startsWith('text/') ||
    TEXT_MIMES.has(mime) ||
    mime.endsWith('+json') ||
    mime.endsWith('+xml') ||
    TEXT_EXTENSIONS.has(ext) ||
    TEXT_FILENAMES.has(lowerName)
  ) {
    return 'text';
  }

  return 'none';
}

function PreviewHeaderBadge({ kind, fileName }: { kind: PreviewKind; fileName: string }) {
  const ext = getFileExtension(fileName);

  if (kind === 'pdf') {
    return (
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[#FEE2E2] text-[#DC2626] dark:bg-[#451A1A] dark:text-[#F87171]">
        <FilePdf size={22} weight="fill" aria-hidden="true" />
      </div>
    );
  }
  if (kind === 'image') {
    return (
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[#DCFCE7] text-[#16A34A] dark:bg-[#143321] dark:text-[#4ADE80]">
        <ImageIcon size={22} weight="fill" aria-hidden="true" />
      </div>
    );
  }
  if (kind === 'video') {
    return (
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[var(--accent-signal-soft)] text-[var(--accent-signal)]">
        <FilmSlate size={22} weight="fill" aria-hidden="true" />
      </div>
    );
  }
  if (kind === 'audio') {
    return (
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[var(--accent-signal-soft)] text-[var(--accent-signal)]">
        <MusicNotes size={22} weight="fill" aria-hidden="true" />
      </div>
    );
  }
  if (kind === 'text') {
    return (
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] text-[var(--text-secondary)]">
        <FileCode size={22} weight="duotone" aria-hidden="true" />
      </div>
    );
  }
  if (['zip', 'tar', 'gz', '7z', 'rar'].includes(ext)) {
    return (
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[#FEF3C7] text-[#D97706] dark:bg-[#3A2B11] dark:text-[#FBBF24]">
        <FileArchive size={22} weight="fill" aria-hidden="true" />
      </div>
    );
  }
  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] text-[var(--text-secondary)]">
      <FileDoc size={22} weight="duotone" aria-hidden="true" />
    </div>
  );
}

const primaryLinkClass =
  'inline-flex h-[42px] items-center justify-center gap-2 rounded-[11px] border border-transparent bg-[var(--accent-signal)] px-5 text-[14.5px] font-semibold text-white shadow-[0_1px_2px_rgba(240,82,11,0.28)] transition-[background-color,transform] duration-150 hover:bg-[var(--accent-signal-hover)] active:scale-[0.99] active:bg-[var(--accent-signal-active)]';

const secondaryLinkClass =
  'inline-flex h-[40px] items-center justify-center gap-2 rounded-[11px] border border-[var(--border-control)] bg-[var(--bg-surface)] px-3.5 text-[13.5px] font-medium text-[var(--text-primary)] shadow-[var(--shadow-control)] transition-[background-color,border-color,transform] duration-150 hover:border-[var(--border-dashed)] hover:bg-[var(--bg-inset)] active:scale-[0.99]';

function ImagePreviewBody({
  file,
  previewUrl,
  downloadUrl,
}: {
  file: PreviewableFile;
  previewUrl: string;
  downloadUrl: string;
}) {
  const { dict } = useI18n();
  const [loaded, setLoaded] = React.useState(false);
  const [errored, setErrored] = React.useState(false);
  const [zoomed, setZoomed] = React.useState(false);

  React.useEffect(() => {
    setLoaded(false);
    setErrored(false);
    setZoomed(false);
  }, [file.id]);

  if (errored) {
    return (
      <div className="flex flex-1 items-center justify-center bg-[var(--bg-inset)] p-6 sm:p-10">
        <div className="w-full max-w-[420px] rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center shadow-[var(--shadow-card)]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--status-danger-soft)] text-[var(--status-danger)]">
            <WarningCircle size={24} weight="fill" aria-hidden="true" />
          </div>
          <p className="mt-3.5 text-[15px] font-semibold text-[var(--text-primary)]">
            {dict.preview.imageErrorTitle}
          </p>
          <p className="mt-1 text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
            {dict.preview.imageErrorBody}
          </p>
          <div className="mt-5 flex justify-center">
            <a href={downloadUrl} download={file.name} className={primaryLinkClass}>
              <DownloadSimple size={17} weight="bold" aria-hidden="true" />
              {dict.common.downloadFile}
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-[260px] flex-1 flex-col bg-[var(--bg-inset)]">
      {!loaded && (
        <div
          className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2.5 text-[var(--text-secondary)]"
          role="status"
          aria-live="polite"
        >
          <CircleNotch size={26} weight="bold" className="animate-spin text-[var(--accent-signal)]" aria-hidden="true" />
          <span className="text-[13.5px] font-medium">{dict.preview.loadingImage}</span>
        </div>
      )}

      <div
        className={cn(
          'slim-scroll flex max-h-[72dvh] flex-1 p-3 sm:p-5',
          zoomed ? 'items-start justify-start overflow-auto' : 'items-center justify-center overflow-hidden',
        )}
      >
        <img
          src={previewUrl}
          alt={file.name}
          onLoad={() => setLoaded(true)}
          onError={() => setErrored(true)}
          onClick={() => loaded && setZoomed((prev) => !prev)}
          className={cn(
            'rounded-[10px] transition-opacity duration-200 select-none',
            loaded ? 'opacity-100' : 'opacity-0',
            zoomed
              ? 'h-auto w-auto max-h-none max-w-none cursor-zoom-out'
              : 'max-h-[calc(72dvh-2.5rem)] max-w-full object-contain cursor-zoom-in',
          )}
        />
      </div>

      {loaded && (
        <div className="flex items-center justify-between gap-3 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5">
          <p className="text-[12.5px] text-[var(--text-secondary)]">
            {dict.preview.imageZoomHint}
          </p>
          <Button
            variant="secondary"
            size="sm"
            className="h-[34px] shrink-0 px-3 text-[13px]"
            aria-pressed={zoomed}
            onClick={() => setZoomed((prev) => !prev)}
          >
            {zoomed ? (
              <>
                <MagnifyingGlassMinus size={15} weight="bold" aria-hidden="true" />
                {dict.preview.fitToView}
              </>
            ) : (
              <>
                <MagnifyingGlassPlus size={15} weight="bold" aria-hidden="true" />
                {dict.preview.zoomActual}
              </>
            )}
          </Button>
        </div>
      )}
    </div>
  );
}

function VideoPreviewBody({
  file,
  previewUrl,
  downloadUrl,
}: {
  file: PreviewableFile;
  previewUrl: string;
  downloadUrl: string;
}) {
  const { dict } = useI18n();
  const [errored, setErrored] = React.useState(false);

  React.useEffect(() => {
    setErrored(false);
  }, [file.id]);

  if (errored) {
    return (
      <div className="flex flex-1 items-center justify-center bg-[var(--bg-inset)] p-6 sm:p-10">
        <div className="w-full max-w-[420px] rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center shadow-[var(--shadow-card)]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--accent-signal-soft)] text-[var(--accent-signal)]">
            <FilmSlate size={24} weight="fill" aria-hidden="true" />
          </div>
          <p className="mt-3.5 text-[15px] font-semibold text-[var(--text-primary)]">
            {dict.preview.videoErrorTitle}
          </p>
          <p className="mt-1 text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
            {dict.preview.videoErrorBody}
          </p>
          <div className="mt-5 flex justify-center">
            <a href={downloadUrl} download={file.name} className={primaryLinkClass}>
              <DownloadSimple size={17} weight="bold" aria-hidden="true" />
              {dict.common.downloadFile}
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 items-center justify-center bg-[var(--bg-inset)] p-3 sm:p-5">
      <video
        key={file.id}
        controls
        playsInline
        preload="metadata"
        src={previewUrl}
        onError={() => setErrored(true)}
        className="max-h-[72dvh] w-full rounded-[12px] bg-black"
      />
    </div>
  );
}

function AudioPreviewBody({
  file,
  previewUrl,
  downloadUrl,
}: {
  file: PreviewableFile;
  previewUrl: string;
  downloadUrl: string;
}) {
  const { dict } = useI18n();
  const [errored, setErrored] = React.useState(false);

  React.useEffect(() => {
    setErrored(false);
  }, [file.id]);

  return (
    <div className="flex flex-1 items-center justify-center bg-[var(--bg-inset)] p-6 sm:p-10">
      <div className="w-full max-w-[520px] rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-card)]">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[12px] bg-[var(--accent-signal-soft)] text-[var(--accent-signal)]">
            <MusicNotes size={24} weight="fill" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-[15.5px] font-semibold text-[var(--text-primary)]">
              {file.name}
            </p>
            <p className="mt-0.5 truncate text-[13px] text-[var(--text-secondary)] tabular-nums">
              {formatBytes(file.size)} · {file.mimeType || dict.preview.audioFileFallback}
            </p>
          </div>
        </div>

        {errored ? (
          <div className="mt-5 rounded-[12px] border border-[var(--status-danger)]/30 bg-[var(--status-danger-soft)] p-4 text-center">
            <p className="text-[13.5px] font-medium text-[var(--status-danger)]">
              {dict.preview.audioError}
            </p>
            <div className="mt-3 flex justify-center">
              <a href={downloadUrl} download={file.name} className={primaryLinkClass}>
                <DownloadSimple size={17} weight="bold" aria-hidden="true" />
                {dict.common.downloadFile}
              </a>
            </div>
          </div>
        ) : (
          <div className="mt-5">
            <audio
              key={file.id}
              controls
              preload="metadata"
              src={previewUrl}
              onError={() => setErrored(true)}
              className="w-full"
            />
          </div>
        )}
      </div>
    </div>
  );
}

function PdfPreviewBody({ file, previewUrl }: { file: PreviewableFile; previewUrl: string }) {
  const { dict } = useI18n();
  return (
    <div className="flex flex-1 flex-col gap-3 bg-[var(--bg-inset)] p-3 sm:p-4">
      <iframe
        key={file.id}
        src={previewUrl}
        title={file.name}
        className="h-[72dvh] w-full rounded-[10px] border border-[var(--border-subtle)] bg-white"
      />
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5">
        <p className="text-[12.5px] text-[var(--text-secondary)]">
          {dict.preview.pdfMobileHint}
        </p>
        <a
          href={previewUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-[34px] shrink-0 items-center justify-center gap-1.5 rounded-[10px] border border-[var(--border-control)] bg-[var(--bg-surface)] px-3 text-[13px] font-medium text-[var(--text-primary)] shadow-[var(--shadow-control)] transition-colors hover:border-[var(--border-dashed)] hover:bg-[var(--bg-inset)] active:scale-[0.99]"
        >
          <ArrowSquareOut size={15} weight="bold" aria-hidden="true" />
          {dict.preview.openPdfNewTab}
        </a>
      </div>
    </div>
  );
}

function TextPreviewBody({
  file,
  previewUrl,
  downloadUrl,
  onCopied,
}: {
  file: PreviewableFile;
  previewUrl: string;
  downloadUrl: string;
  onCopied?: () => void;
}) {
  const { dict } = useI18n();
  const [content, setContent] = React.useState<string>('');
  const [loading, setLoading] = React.useState<boolean>(true);
  const [errorState, setErrorState] = React.useState<
    { kind: 'http'; status: number } | { kind: 'custom'; message: string } | { kind: 'fallback' } | null
  >(null);
  const [truncated, setTruncated] = React.useState<boolean>(false);
  const [wrapLines, setWrapLines] = React.useState<boolean>(true);
  const [copied, setCopied] = React.useState<boolean>(false);
  const [reloadKey, setReloadKey] = React.useState<number>(0);

  React.useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setErrorState(null);
    setTruncated(false);
    setCopied(false);

    fetch(previewUrl, {
      credentials: 'same-origin',
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) {
          setErrorState({ kind: 'http', status: res.status });
          setLoading(false);
          return;
        }
        const isTruncated =
          res.headers.get('X-Preview-Truncated')?.trim().toLowerCase() === 'true';
        const text = await res.text();
        if (controller.signal.aborted) return;
        setContent(text);
        setTruncated(isTruncated);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        if (err instanceof Error && err.message) {
          setErrorState({ kind: 'custom', message: err.message });
        } else {
          setErrorState({ kind: 'fallback' });
        }
        setLoading(false);
      });

    return () => controller.abort();
  }, [file.id, previewUrl, reloadKey]);

  const handleCopy = React.useCallback(async () => {
    if (!content) return;
    const ok = await copyText(content);
    if (ok) {
      setCopied(true);
      onCopied?.();
      window.setTimeout(() => setCopied(false), 1800);
    }
  }, [content, onCopied]);

  if (loading) {
    return (
      <div
        className="flex min-h-[260px] flex-1 flex-col items-center justify-center gap-2.5 bg-[var(--bg-inset)] p-8 text-[var(--text-secondary)]"
        role="status"
        aria-live="polite"
      >
        <CircleNotch size={26} weight="bold" className="animate-spin text-[var(--accent-signal)]" aria-hidden="true" />
        <span className="text-[13.5px] font-medium">{dict.preview.loadingText}</span>
      </div>
    );
  }

  if (errorState) {
    const errorMessage =
      errorState.kind === 'http'
        ? dict.preview.textFetchFailed(errorState.status)
        : errorState.kind === 'custom'
          ? errorState.message
          : dict.preview.textLoadErrorFallback;

    return (
      <div className="flex flex-1 items-center justify-center bg-[var(--bg-inset)] p-6 sm:p-10">
        <div className="w-full max-w-[420px] rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center shadow-[var(--shadow-card)]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--status-danger-soft)] text-[var(--status-danger)]">
            <WarningCircle size={24} weight="fill" aria-hidden="true" />
          </div>
          <p className="mt-3.5 text-[15px] font-semibold text-[var(--text-primary)]">
            {dict.preview.textErrorTitle}
          </p>
          <p className="mt-1 text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
            {errorMessage}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <Button variant="secondary" size="md" onClick={() => setReloadKey((k) => k + 1)}>
              {dict.common.retry}
            </Button>
            <a href={downloadUrl} download={file.name} className={primaryLinkClass}>
              <DownloadSimple size={17} weight="bold" aria-hidden="true" />
              {dict.common.downloadFile}
            </a>
          </div>
        </div>
      </div>
    );
  }

  const lineCount = content.length === 0 ? 0 : content.split(/\r?\n/).length;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-[var(--text-secondary)] tabular-nums">
          <span>{dict.preview.linesCount(lineCount)}</span>
          {truncated && (
            <span className="inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--accent-signal-border)] bg-[var(--accent-signal-soft)] px-2.5 py-0.5 text-[12px] font-medium text-[var(--status-danger-text)]">
              {dict.preview.truncatedBadge}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            className="h-[34px] px-3 text-[13px]"
            aria-pressed={wrapLines}
            onClick={() => setWrapLines((prev) => !prev)}
          >
            <TextAlignLeft size={15} weight="bold" aria-hidden="true" />
            {wrapLines ? dict.preview.wrapOn : dict.preview.wrapOff}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            className="h-[34px] px-3 text-[13px]"
            disabled={!content}
            onClick={handleCopy}
          >
            {copied ? (
              <>
                <Check size={15} weight="bold" className="text-[var(--status-success)]" aria-hidden="true" />
                {dict.preview.copied}
              </>
            ) : (
              <>
                <Copy size={15} weight="bold" aria-hidden="true" />
                {dict.preview.copyText}
              </>
            )}
          </Button>
        </div>
      </div>

      {content.length === 0 ? (
        <div className="flex min-h-[200px] flex-1 items-center justify-center bg-[var(--bg-inset)] p-8 text-[13.5px] text-[var(--text-muted)]">
          {dict.preview.emptyFile}
        </div>
      ) : (
        <pre
          className={cn(
            'slim-scroll m-0 max-h-[64dvh] flex-1 overflow-auto bg-[var(--bg-inset)] p-4 font-mono text-[13px] leading-[1.6] text-[var(--text-primary)] sm:p-5',
            wrapLines ? 'whitespace-pre-wrap break-words' : 'whitespace-pre',
          )}
        >
          <code>{content}</code>
        </pre>
      )}
    </div>
  );
}

function UnsupportedPreviewBody({
  file,
  downloadUrl,
}: {
  file: PreviewableFile;
  downloadUrl: string;
}) {
  const { dict } = useI18n();
  return (
    <div className="flex flex-1 items-center justify-center bg-[var(--bg-inset)] p-6 sm:p-12">
      <div className="w-full max-w-[440px] rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center shadow-[var(--shadow-card)]">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] text-[var(--text-secondary)]">
          <FileDoc size={24} weight="duotone" aria-hidden="true" />
        </div>
        <h3 className="mt-3.5 text-[15.5px] font-semibold text-[var(--text-primary)]">
          {dict.preview.unsupportedTitle}
        </h3>
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
          {dict.preview.unsupportedBody}
        </p>
        <p className="mt-3 text-[12.5px] text-[var(--text-muted)] tabular-nums">
          {formatBytes(file.size)} · {file.mimeType || dict.preview.binaryFileFallback}
        </p>
        <div className="mt-5 flex justify-center">
          <a href={downloadUrl} download={file.name} className={primaryLinkClass}>
            <DownloadSimple size={17} weight="bold" aria-hidden="true" />
            {dict.common.downloadFile}
          </a>
        </div>
      </div>
    </div>
  );
}

export function FilePreviewDialog({ file, onClose, onCopied }: FilePreviewDialogProps) {
  const { dict } = useI18n();
  const kind: PreviewKind = file ? resolvePreviewKind(file) : 'none';
  const encodedId = file ? encodeURIComponent(file.id) : '';
  const previewUrl = file ? `/api/files/${encodedId}/preview` : '';
  const downloadUrl = file ? `/api/files/${encodedId}/download` : '';

  const ext = file ? getFileExtension(file.name) : '';
  const typeLabel =
    file?.mimeType || (ext ? dict.preview.extFileLabel(ext) : dict.preview.genericFileLabel);

  return (
    <Dialog.Root
      open={file !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] transition-opacity duration-200 data-[starting-style]:opacity-0 data-[ending-style]:opacity-0" />
        <Dialog.Viewport className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5">
          <Dialog.Popup className="flex max-h-[90dvh] w-[95vw] max-w-[960px] flex-col overflow-hidden rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-[0_24px_60px_rgba(0,0,0,0.24)] transition-[opacity,transform] duration-200 data-[starting-style]:scale-[0.98] data-[starting-style]:opacity-0 data-[ending-style]:scale-[0.98] data-[ending-style]:opacity-0">
            {file && (
              <>
                <header className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3.5 sm:px-5">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <PreviewHeaderBadge kind={kind} fileName={file.name} />
                    <div className="min-w-0 flex-1">
                      <Dialog.Title
                        title={file.name}
                        className="truncate text-[15.5px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]"
                      >
                        {file.name}
                      </Dialog.Title>
                      <Dialog.Description className="mt-0.5 truncate text-[12.5px] text-[var(--text-secondary)] tabular-nums">
                        {formatBytes(file.size)} · {typeLabel}
                      </Dialog.Description>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {kind !== 'none' && (
                      <a
                        href={previewUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={dict.preview.openInNewTabAriaLabel(file.name)}
                        title={dict.preview.openInNewTab}
                        className={cn(secondaryLinkClass, 'px-2.5 sm:px-3.5')}
                      >
                        <ArrowSquareOut size={17} weight="bold" aria-hidden="true" />
                        <span className="hidden md:inline">{dict.preview.openInNewTab}</span>
                      </a>
                    )}
                    <a
                      href={downloadUrl}
                      download={file.name}
                      aria-label={dict.preview.downloadAriaLabel(file.name)}
                      className={cn(secondaryLinkClass, 'px-2.5 sm:px-3.5')}
                    >
                      <DownloadSimple size={17} weight="bold" aria-hidden="true" />
                      <span className="hidden sm:inline">{dict.common.download}</span>
                    </a>
                    <Dialog.Close
                      aria-label={dict.preview.closeAriaLabel}
                      className="inline-flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-[11px] border border-[var(--border-control)] bg-[var(--bg-surface)] text-[var(--text-secondary)] shadow-[var(--shadow-control)] transition-colors hover:border-[var(--border-dashed)] hover:bg-[var(--bg-inset)] hover:text-[var(--text-primary)] active:scale-[0.99]"
                    >
                      <X size={18} weight="bold" aria-hidden="true" />
                    </Dialog.Close>
                  </div>
                </header>

                <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                  {kind === 'image' && (
                    <ImagePreviewBody
                      file={file}
                      previewUrl={previewUrl}
                      downloadUrl={downloadUrl}
                    />
                  )}
                  {kind === 'video' && (
                    <VideoPreviewBody
                      file={file}
                      previewUrl={previewUrl}
                      downloadUrl={downloadUrl}
                    />
                  )}
                  {kind === 'audio' && (
                    <AudioPreviewBody
                      file={file}
                      previewUrl={previewUrl}
                      downloadUrl={downloadUrl}
                    />
                  )}
                  {kind === 'pdf' && <PdfPreviewBody file={file} previewUrl={previewUrl} />}
                  {kind === 'text' && (
                    <TextPreviewBody
                      file={file}
                      previewUrl={previewUrl}
                      downloadUrl={downloadUrl}
                      onCopied={onCopied}
                    />
                  )}
                  {kind === 'none' && (
                    <UnsupportedPreviewBody file={file} downloadUrl={downloadUrl} />
                  )}
                </div>
              </>
            )}
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
