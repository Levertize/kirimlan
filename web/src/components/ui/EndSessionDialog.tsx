import { Dialog } from '@base-ui/react/dialog';
import { WarningCircle } from '@phosphor-icons/react';
import { useI18n } from '@/lib/i18n';
import { Button } from './Button';

interface EndSessionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ephemeral: boolean;
  loading: boolean;
  onConfirm: () => void;
}

export function EndSessionDialog({
  open,
  onOpenChange,
  ephemeral,
  loading,
  onConfirm,
}: EndSessionDialogProps) {
  const { dict } = useI18n();

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/40 transition-opacity" />
        <Dialog.Viewport className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <Dialog.Popup className="w-full max-w-[400px] rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5 shadow-[0_16px_40px_rgba(0,0,0,0.18)]">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--accent-signal-soft)] text-[var(--status-danger)]">
                <WarningCircle size={22} weight="fill" aria-hidden="true" />
              </div>
              <div>
                <Dialog.Title className="text-[16px] font-semibold text-[var(--text-primary)]">
                  {dict.endSession.title}
                </Dialog.Title>
                <Dialog.Description className="mt-1.5 text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
                  {dict.endSession.description}
                </Dialog.Description>
                {ephemeral && (
                  <p className="mt-2.5 rounded-[10px] border border-[var(--status-danger)]/30 bg-[var(--status-danger-soft)] px-3 py-2 text-[12.5px] font-medium text-[var(--status-danger)]">
                    {dict.endSession.ephemeralWarning}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <Dialog.Close
                render={<Button variant="secondary" size="md" disabled={loading} />}
              >
                {dict.endSession.keepRunning}
              </Dialog.Close>
              <Button variant="primary" size="md" loading={loading} onClick={onConfirm}>
                {dict.endSession.confirm}
              </Button>
            </div>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
