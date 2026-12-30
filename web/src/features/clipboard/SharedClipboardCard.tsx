import * as React from 'react';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import {
  ArrowCounterClockwise,
  ArrowSquareOut,
  Check,
  ClipboardText,
  ClockCounterClockwise,
  Copy,
  LinkSimple,
  PaperPlaneTilt,
  TextAlignLeft,
  Trash,
} from '@phosphor-icons/react';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { useI18n } from '@/lib/i18n';
import type { ClipboardItem, WSConnectionState } from '@/lib/types';
import { copyText } from '@/lib/utils';

interface SharedClipboardCardProps {
  items: ClipboardItem[];
  connectionState: WSConnectionState;
  onSend: (text: string) => boolean;
  onClear: () => void;
  onDeleteItem?: (item: ClipboardItem) => void;
  canUndo?: boolean;
  undoLabel?: string;
  onUndo?: () => void;
  onCopied?: () => void;
  onSent?: () => void;
  onCleared?: () => void;
}

export function SharedClipboardCard({
  items,
  connectionState,
  onSend,
  onClear,
  onDeleteItem,
  canUndo = false,
  undoLabel,
  onUndo,
  onCopied,
  onSent,
  onCleared,
}: SharedClipboardCardProps) {
  const { dict } = useI18n();
  const [draft, setDraft] = React.useState('');
  const [copiedId, setCopiedId] = React.useState<string | null>(null);
  const [listRef] = useAutoAnimate<HTMLUListElement>({ duration: 200 });

  const isLive = connectionState === 'connected';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    if (trimmed.length > 65536) {
      toast.error(dict.clipboard.toastTooLong);
      return;
    }
    const ok = onSend(trimmed);
    if (ok) {
      setDraft('');
      onSent?.();
    } else {
      toast.error(dict.clipboard.toastReconnecting);
    }
  };

  const handleCopy = async (item: ClipboardItem) => {
    const ok = await copyText(item.text);
    if (ok) {
      setCopiedId(item.id);
      onCopied?.();
      toast.success(dict.clipboard.toastCopied);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === item.id ? null : prev));
      }, 1600);
    } else {
      toast.error(dict.clipboard.toastCopyFailed);
    }
  };

  const handleClear = () => {
    onClear();
    onCleared?.();
  };

  const statusText =
    connectionState === 'connected'
      ? dict.clipboard.statusLive
      : connectionState === 'reconnecting'
        ? dict.clipboard.statusReconnecting
        : connectionState === 'closed'
          ? dict.clipboard.statusClosed
          : dict.clipboard.statusConnecting;

  return (
    <section className="card-panel p-5 sm:p-6" aria-label={dict.clipboard.sectionAriaLabel}>
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <ClipboardText
            size={22}
            weight="fill"
            className="text-[var(--accent-signal)]"
            aria-hidden="true"
          />
          <h2 className="text-[17px] font-bold tracking-[-0.015em] text-[var(--text-primary)]">
            {dict.clipboard.title}
          </h2>
        </div>

        <div className="inline-flex items-center gap-2 text-[14px] font-medium text-[var(--text-primary)]">
          <span
            className="h-[9px] w-[9px] rounded-full"
            style={{
              backgroundColor: isLive
                ? 'var(--status-success)'
                : connectionState === 'closed'
                  ? 'var(--status-danger)'
                  : 'var(--accent-signal)',
            }}
            aria-hidden="true"
          />
          <span>{statusText}</span>
        </div>
      </header>

      <form onSubmit={handleSubmit} className="mt-4 flex items-center gap-3">
        <label htmlFor="clipboard-input" className="sr-only">
          {dict.clipboard.inputSrLabel}
        </label>
        <div className="relative flex-1 min-w-0">
          <LinkSimple
            size={20}
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-secondary)]"
            aria-hidden="true"
          />
          <input
            id="clipboard-input"
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={dict.clipboard.inputPlaceholder}
            disabled={connectionState === 'closed'}
            className="h-[48px] w-full rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] pl-11 pr-4 text-[15px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors focus:border-[var(--accent-signal)] focus:bg-[var(--bg-surface)] focus:outline-none"
          />
        </div>
        <Button
          type="submit"
          variant="primary"
          size="lg"
          disabled={!draft.trim() || !isLive}
          className="h-[48px] px-5 sm:px-6 shrink-0"
        >
          <PaperPlaneTilt size={18} weight="fill" aria-hidden="true" />
          {dict.clipboard.send}
        </Button>
      </form>

      <div className="mt-5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[14.5px] font-semibold text-[var(--text-primary)]">
          <ClockCounterClockwise
            size={18}
            className="text-[var(--text-secondary)]"
            aria-hidden="true"
          />
          <span>{dict.clipboard.recentTitle}</span>
        </div>
        <Button
          variant="secondary"
          size="sm"
          className="h-[34px] px-3.5 text-[13.5px]"
          disabled={items.length === 0 || !isLive}
          onClick={handleClear}
        >
          {dict.clipboard.clear}
        </Button>
      </div>

      <AnimatePresence initial={false}>
        {canUndo && onUndo && (
          <motion.div
            key="clipboard-undo-bar"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            role="status"
            aria-live="polite"
            className="mt-3 flex flex-wrap items-center justify-between gap-2.5 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-3.5 py-2.5"
          >
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <span
                className="h-[7px] w-[7px] shrink-0 rounded-full bg-[var(--accent-signal)]"
                aria-hidden="true"
              />
              <p className="min-w-0 text-[13.5px] font-medium leading-snug text-[var(--text-primary)]">
                {undoLabel || dict.clipboard.undoFallbackLabel}
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              className="h-[34px] shrink-0 px-3 text-[13.5px] font-semibold"
              disabled={!isLive}
              onClick={onUndo}
            >
              <ArrowCounterClockwise
                size={15}
                weight="bold"
                className="text-[var(--accent-signal)]"
                aria-hidden="true"
              />
              <span>{dict.clipboard.undo}</span>
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      {items.length === 0 ? (
        <div className="mt-3 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-inset)]/60 px-4 py-6 text-center">
          <p className="text-[14px] text-[var(--text-secondary)]">
            {dict.clipboard.empty}
          </p>
        </div>
      ) : (
        <ul ref={listRef} className="mt-3 space-y-2.5">
          {items.map((item) => {
            const isCopied = copiedId === item.id;
            return (
              <li
                key={item.id}
                className="flex flex-col gap-3 rounded-[13px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span
                    className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-inset)] text-[var(--text-secondary)]"
                    aria-hidden="true"
                  >
                    {item.isUrl ? <LinkSimple size={17} /> : <TextAlignLeft size={17} />}
                  </span>
                  <div className="min-w-0">
                    <p
                      className={
                        item.isUrl
                          ? 'break-all font-mono text-[14.5px] font-medium text-[var(--text-primary)]'
                          : 'break-words text-[15px] font-medium text-[var(--text-primary)]'
                      }
                    >
                      {item.text}
                    </p>
                    <p className="mt-0.5 text-[13px] text-[var(--text-secondary)] tabular-nums">
                      {dict.relativeTime(item.createdAt)} · {item.senderLabel}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  {item.isUrl && (
                    <a
                      href={item.text}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-[40px] items-center justify-center gap-1.5 rounded-[11px] px-3 text-[13.5px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-inset)] hover:text-[var(--text-primary)]"
                    >
                      <ArrowSquareOut size={16} aria-hidden="true" />
                      {dict.clipboard.open}
                    </a>
                  )}
                  <Button
                    variant="secondary"
                    size="md"
                    className="h-[40px] min-w-[92px] px-4 text-[14px]"
                    onClick={() => handleCopy(item)}
                  >
                    <span className="inline-flex h-4 w-4 items-center justify-center">
                      <AnimatePresence mode="wait" initial={false}>
                        {isCopied ? (
                          <motion.span
                            key="check"
                            initial={{ scale: 0.5, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.6, opacity: 0 }}
                            transition={{ type: 'spring', stiffness: 520, damping: 22 }}
                            className="inline-flex items-center justify-center"
                          >
                            <Check
                              size={16}
                              weight="bold"
                              className="text-[var(--status-success)]"
                              aria-hidden="true"
                            />
                          </motion.span>
                        ) : (
                          <motion.span
                            key="copy"
                            initial={{ scale: 0.75, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.75, opacity: 0 }}
                            transition={{ duration: 0.12 }}
                            className="inline-flex items-center justify-center"
                          >
                            <Copy size={16} aria-hidden="true" />
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </span>
                    <span>{isCopied ? dict.clipboard.copied : dict.clipboard.copy}</span>
                  </Button>
                  {onDeleteItem && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-[40px] w-[40px] shrink-0 border border-transparent text-[var(--text-secondary)] hover:border-[var(--status-danger)]/35 hover:bg-[var(--status-danger-soft)] hover:text-[var(--status-danger)] active:bg-[var(--status-danger-soft)] active:text-[var(--status-danger)] focus-visible:border-[var(--status-danger)]/45 focus-visible:bg-[var(--status-danger-soft)] focus-visible:text-[var(--status-danger)]"
                      disabled={!isLive}
                      aria-label={dict.clipboard.deleteItemAriaLabel}
                      title={dict.clipboard.deleteItemAriaLabel}
                      onClick={() => onDeleteItem(item)}
                    >
                      <Trash size={17} weight="regular" aria-hidden="true" />
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
