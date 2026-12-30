import { Broadcast, CaretUp } from '@phosphor-icons/react';
import { AnimatePresence, motion } from 'motion/react';
import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import { useI18n } from '@/lib/i18n';
import type { TransferProgress } from '@/lib/types';
import { formatSpeed } from '@/lib/utils';

interface ActiveTransferCardProps {
  transfer: TransferProgress | null;
  saveDir: string;
  ephemeral: boolean;
}

const STATE_EASE = [0.22, 1, 0.36, 1] as const;

export function ActiveTransferCard({ transfer, saveDir, ephemeral }: ActiveTransferCardProps) {
  const { dict } = useI18n();
  const isActive = Boolean(transfer && transfer.state === 'active');
  const speed = formatSpeed(transfer?.speedBps ?? 0);
  const numericSpeed = Number.parseFloat(speed.value) || 0;
  const speedDecimals = speed.value.includes('.') ? 1 : 0;
  const percent = transfer ? Math.max(0, Math.min(100, transfer.percent)) : 0;
  const progressScale = isActive ? Math.max(0.04, percent / 100) : 0;
  const dirLabel = transfer?.direction === 'tx' ? 'TX' : 'RX';

  return (
    <section
      className="card-panel active-transfer-surface flex flex-col justify-between p-5 sm:p-6 min-h-[178px]"
      aria-label={dict.activeTransfer.sectionAriaLabel}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <motion.div
            key={isActive ? 'transfer-icon-active' : 'transfer-icon-standby'}
            initial={isActive ? { scale: 0.88, opacity: 0.7 } : false}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 420, damping: 24 }}
            className="flex h-[58px] w-[58px] shrink-0 items-center justify-center rounded-full bg-[var(--accent-signal-soft)] text-[var(--accent-signal)]"
            aria-hidden="true"
          >
            <Broadcast size={30} weight="duotone" />
          </motion.div>

          <div className="min-w-0">
            <p className="text-[15.5px] font-semibold text-[var(--text-primary)]">
              {dict.activeTransfer.title}
            </p>

            <AnimatePresence mode="wait" initial={false}>
              {isActive && transfer ? (
                <motion.div
                  key="state-active"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18, ease: STATE_EASE }}
                  className="mt-1.5 flex flex-wrap items-baseline gap-x-3.5 gap-y-1"
                >
                  <div className="flex items-baseline gap-1.5 tabular-nums">
                    <AnimatedNumber
                      value={numericSpeed}
                      decimals={speedDecimals}
                      className="text-[38px] sm:text-[44px] font-bold leading-[1.02] tracking-[-0.03em] text-[var(--text-primary)]"
                    />
                    <span className="text-[18px] sm:text-[19px] font-semibold text-[var(--text-primary)]">
                      {speed.unit}
                    </span>
                  </div>
                  <span
                    className="hidden sm:inline-block h-7 w-px bg-[var(--border-control)] self-center"
                    aria-hidden="true"
                  />
                  <span className="text-[15.5px] font-medium text-[var(--text-primary)] tabular-nums">
                    {dict.activeTransfer.remainingFromSeconds(transfer.etaSeconds)}
                  </span>
                </motion.div>
              ) : (
                <motion.div
                  key="state-standby"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18, ease: STATE_EASE }}
                  className="mt-1.5"
                >
                  <p className="text-[24px] sm:text-[26px] font-bold leading-[1.15] tracking-[-0.02em] text-[var(--text-primary)]">
                    {dict.activeTransfer.standbyHeadline}
                  </p>
                  <p className="mt-1 truncate text-[13.5px] text-[var(--text-secondary)]">
                    {ephemeral ? (
                      dict.activeTransfer.ephemeralHint
                    ) : (
                      <>
                        {dict.activeTransfer.savingTo}{' '}
                        <span className="font-mono text-[13px] text-[var(--text-primary)]">{saveDir}</span>
                      </>
                    )}
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        <div className="shrink-0 text-right tabular-nums pt-0.5">
          <AnimatePresence mode="wait" initial={false}>
            {isActive && transfer ? (
              <motion.div
                key="badge-active"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18, ease: STATE_EASE }}
                className="inline-flex items-center gap-1 text-[15px] font-bold"
              >
                <span className="text-[var(--text-primary)]">{dirLabel}</span>
                <CaretUp size={14} weight="bold" className="text-[var(--accent-signal)]" aria-hidden="true" />
                <span className="text-[var(--accent-signal)]">
                  <AnimatedNumber value={percent} decimals={0} />%
                </span>
              </motion.div>
            ) : (
              <motion.span
                key="badge-standby"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18, ease: STATE_EASE }}
                className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[var(--text-secondary)]"
              >
                <span className="h-[7px] w-[7px] rounded-full bg-[var(--status-success)]" aria-hidden="true" />
                {dict.activeTransfer.standbyBadge}
              </motion.span>
            )}
          </AnimatePresence>
        </div>
      </div>

      <div className="mt-5">
        <div
          className="h-[10px] w-full overflow-hidden rounded-full bg-[var(--progress-track)]"
          role="progressbar"
          aria-valuenow={isActive ? percent : 0}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={
            isActive && transfer
              ? dict.activeTransfer.progressAriaLabel(transfer.name, percent)
              : dict.activeTransfer.noActiveAriaLabel
          }
        >
          <motion.div
            className="h-full w-full origin-left rounded-full bg-[var(--accent-signal-bar)]"
            initial={false}
            animate={{ scaleX: progressScale, opacity: isActive ? 1 : 0 }}
            transition={{ duration: 0.2, ease: STATE_EASE }}
          />
        </div>
        <AnimatePresence initial={false}>
          {isActive && transfer && (
            <motion.p
              key="active-filename"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -2 }}
              transition={{ duration: 0.16, ease: STATE_EASE }}
              className="mt-2 truncate text-[13px] text-[var(--text-secondary)]"
            >
              {transfer.name} ({transfer.fromLabel})
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
