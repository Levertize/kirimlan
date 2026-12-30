import * as React from 'react';
import { Select } from '@base-ui/react/select';
import {
  ArrowClockwise,
  CaretDown,
  Check,
  Copy,
  Globe,
  Lightning,
  LinkSimple,
  LockSimple,
  Question,
  WifiHigh,
} from '@phosphor-icons/react';
import { AnimatePresence, motion } from 'motion/react';
import { QRCodeSVG } from 'qrcode.react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { TactileSwitch } from '@/components/ui/Switch';
import { useI18n } from '@/lib/i18n';
import type { InterfaceInfo } from '@/lib/types';
import { copyText } from '@/lib/utils';

interface PairingInspectorProps {
  lanUrl: string;
  displayUrl: string;
  interfaces: InterfaceInfo[];
  pinEnabled: boolean;
  pinCode: string;
  ephemeral: boolean;
  busyControl: string | null;
  onSelectInterface: (ip: string) => void;
  onTogglePIN: (enabled: boolean) => void;
  onRegeneratePIN: () => void;
  onToggleEphemeral: (enabled: boolean) => void;
  onCopiedUrl?: () => void;
  onOpenGuide?: () => void;
}

function SignalBarsIcon() {
  return (
    <svg width="20" height="16" viewBox="0 0 20 16" fill="none" aria-hidden="true">
      <rect x="1" y="10" width="3" height="5" rx="1.2" fill="var(--status-success)" />
      <rect x="6" y="7" width="3" height="8" rx="1.2" fill="var(--status-success)" />
      <rect x="11" y="4" width="3" height="11" rx="1.2" fill="var(--status-success)" />
      <rect x="16" y="1" width="3" height="14" rx="1.2" fill="var(--status-success)" />
    </svg>
  );
}

export function PairingInspector({
  lanUrl,
  displayUrl,
  interfaces,
  pinEnabled,
  pinCode,
  ephemeral,
  busyControl,
  onSelectInterface,
  onTogglePIN,
  onRegeneratePIN,
  onToggleEphemeral,
  onCopiedUrl,
  onOpenGuide,
}: PairingInspectorProps) {
  const { dict } = useI18n();
  const [copiedUrl, setCopiedUrl] = React.useState(false);

  const activeIface = interfaces.find((i) => i.active) ?? interfaces[0];
  const digits = (pinCode || '----').padEnd(4, '-').slice(0, 4).split('');
  const canSwitchInterface = interfaces.length > 1;
  const qrValue = lanUrl || displayUrl || window.location.origin;

  const handleCopyPairingUrl = async () => {
    const ok = await copyText(lanUrl || displayUrl);
    if (ok) {
      setCopiedUrl(true);
      onCopiedUrl?.();
      toast.success(dict.pairing.toastUrlCopied);
      window.setTimeout(() => setCopiedUrl(false), 1600);
    } else {
      toast.error(dict.pairing.toastUrlCopyFailed);
    }
  };

  return (
    <aside className="flex flex-col gap-3.5" aria-label={dict.pairing.asideAriaLabel}>
      {/* 1. Pair Device Card */}
      <section className="card-panel p-4">
        <header className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <LinkSimple size={20} weight="bold" className="text-[var(--text-primary)]" aria-hidden="true" />
            <h2 className="text-[16.5px] font-bold tracking-[-0.015em] text-[var(--text-primary)]">
              {dict.pairing.title}
            </h2>
          </div>
          <div className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[var(--text-secondary)]">
            <span
              className="h-[8px] w-[8px] rounded-full bg-[var(--status-success)]"
              aria-hidden="true"
            />
            <span>{dict.pairing.readyToPair}</span>
          </div>
        </header>

        <div className="mt-3 flex flex-col items-center rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-inset)]/40 p-3.5">
          {/* Pure white quiet zone guarantees scannability in both Light and Dark mode */}
          <div className="rounded-[12px] bg-white p-3 shadow-[0_1px_2px_rgba(0,0,0,0.06)]">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={qrValue}
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              >
                <QRCodeSVG
                  value={qrValue}
                  size={176}
                  level="M"
                  bgColor="#FFFFFF"
                  fgColor="#18171A"
                />
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="mt-3.5 flex h-[42px] w-full items-center justify-between gap-2 rounded-[11px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-3.5">
            <span className="truncate font-mono text-[14px] font-medium text-[var(--text-primary)]">
              {displayUrl}
            </span>
            <button
              type="button"
              onClick={handleCopyPairingUrl}
              aria-label={dict.pairing.copyUrlAriaLabel}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
            >
              <AnimatePresence mode="wait" initial={false}>
                {copiedUrl ? (
                  <motion.span
                    key="inline-check"
                    initial={{ scale: 0.5, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.6, opacity: 0 }}
                    transition={{ type: 'spring', stiffness: 520, damping: 22 }}
                    className="inline-flex items-center justify-center"
                  >
                    <Check size={17} weight="bold" className="text-[var(--status-success)]" aria-hidden="true" />
                  </motion.span>
                ) : (
                  <motion.span
                    key="inline-copy"
                    initial={{ scale: 0.75, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.75, opacity: 0 }}
                    transition={{ duration: 0.12 }}
                    className="inline-flex items-center justify-center"
                  >
                    <Copy size={17} aria-hidden="true" />
                  </motion.span>
                )}
              </AnimatePresence>
            </button>
          </div>

          <Button
            variant="secondary"
            size="md"
            onClick={handleCopyPairingUrl}
            className="mt-3 h-[44px] w-full text-[14.5px]"
          >
            <span className="inline-flex h-[17px] w-[17px] items-center justify-center">
              <AnimatePresence mode="wait" initial={false}>
                {copiedUrl ? (
                  <motion.span
                    key="btn-check"
                    initial={{ scale: 0.5, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.6, opacity: 0 }}
                    transition={{ type: 'spring', stiffness: 520, damping: 22 }}
                    className="inline-flex items-center justify-center"
                  >
                    <Check size={17} weight="bold" className="text-[var(--status-success)]" aria-hidden="true" />
                  </motion.span>
                ) : (
                  <motion.span
                    key="btn-copy"
                    initial={{ scale: 0.75, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.75, opacity: 0 }}
                    transition={{ duration: 0.12 }}
                    className="inline-flex items-center justify-center"
                  >
                    <Copy size={17} aria-hidden="true" />
                  </motion.span>
                )}
              </AnimatePresence>
            </span>
            <span>{copiedUrl ? dict.pairing.copiedUrl : dict.pairing.copyUrl}</span>
          </Button>

          {onOpenGuide && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onOpenGuide}
              className="mt-2 h-[34px] w-full text-[13.5px] text-[var(--text-secondary)]"
            >
              <Question size={15} aria-hidden="true" />
              {dict.pairing.connectionGuide}
            </Button>
          )}
        </div>
      </section>

      {/* 2. Network Card (coss / Base UI Select, zero duplicate native arrow) */}
      <section className="card-panel p-4">
        <header className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Globe size={20} className="text-[var(--text-primary)]" aria-hidden="true" />
            <h2 className="text-[15.5px] font-bold text-[var(--text-primary)]">{dict.pairing.networkTitle}</h2>
          </div>
          <SignalBarsIcon />
        </header>

        <div className="mt-3">
          {canSwitchInterface ? (
            <Select.Root
              value={activeIface?.ip ?? ''}
              disabled={busyControl === 'interface'}
              onValueChange={(val) => {
                if (typeof val === 'string' && val) {
                  onSelectInterface(val);
                }
              }}
            >
              <Select.Trigger
                aria-label={dict.pairing.selectInterfaceAriaLabel}
                className="flex h-[40px] w-full items-center justify-between gap-2 rounded-[10px] px-1.5 text-[14.5px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-inset)]"
              >
                <span className="inline-flex items-center gap-2.5 min-w-0">
                  <WifiHigh size={18} className="shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
                  <span className="truncate tabular-nums">
                    {activeIface ? `${activeIface.name} · ${activeIface.ip}` : dict.pairing.detectingNetwork}
                  </span>
                </span>
                <Select.Icon className="shrink-0 text-[var(--text-secondary)]">
                  <CaretDown size={16} weight="bold" aria-hidden="true" />
                </Select.Icon>
              </Select.Trigger>

              <Select.Portal>
                <Select.Positioner sideOffset={6} align="start" className="z-50">
                  <Select.Popup className="min-w-[260px] rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1.5 shadow-[0_10px_28px_rgba(0,0,0,0.14)]">
                    <Select.List className="space-y-0.5">
                      {interfaces.map((iface) => (
                        <Select.Item
                          key={iface.ip}
                          value={iface.ip}
                          className="flex items-center justify-between gap-3 rounded-[9px] px-3 py-2.5 text-[14px] font-medium text-[var(--text-primary)] outline-none data-[highlighted]:bg-[var(--bg-inset)]"
                        >
                          <Select.ItemText className="tabular-nums">
                            {iface.name} · {iface.ip}
                          </Select.ItemText>
                          <Select.ItemIndicator>
                            <Check size={15} weight="bold" className="text-[var(--accent-signal)]" aria-hidden="true" />
                          </Select.ItemIndicator>
                        </Select.Item>
                      ))}
                    </Select.List>
                  </Select.Popup>
                </Select.Positioner>
              </Select.Portal>
            </Select.Root>
          ) : (
            <div className="flex items-center gap-2.5 px-0.5 py-1 text-[14.5px] font-medium text-[var(--text-primary)]">
              <WifiHigh size={18} className="shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
              <span className="truncate tabular-nums">
                {activeIface ? `${activeIface.name} · ${activeIface.ip}` : dict.pairing.localInterfaceActive}
              </span>
            </div>
          )}
        </div>
      </section>

      {/* 3. 4-Digit PIN & Ephemeral Mode */}
      <section className="card-panel divide-y divide-[var(--border-subtle)]">
        <div className="p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <LockSimple size={19} weight="bold" className="text-[var(--text-primary)]" aria-hidden="true" />
              <h2 className="text-[15.5px] font-bold text-[var(--text-primary)]">
                {dict.pairing.pinTitle}
              </h2>
            </div>
            <TactileSwitch
              checked={pinEnabled}
              disabled={busyControl === 'pin'}
              onCheckedChange={onTogglePIN}
              ariaLabel={dict.pairing.pinSwitchAriaLabel}
            />
          </div>

          {pinEnabled ? (
            <div className="mt-3.5 flex items-center gap-2.5">
              <div className="grid grid-cols-4 gap-2 flex-1" aria-label={dict.pairing.activePinAriaLabel(pinCode)}>
                {digits.map((digit, idx) => (
                  <div
                    key={idx}
                    className="relative flex h-[46px] items-center justify-center overflow-hidden rounded-[11px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] text-[22px] font-bold text-[var(--text-primary)] tabular-nums"
                  >
                    <AnimatePresence mode="popLayout" initial={false}>
                      <motion.span
                        key={`${pinCode}-${idx}`}
                        initial={{ y: -6, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        exit={{ y: 6, opacity: 0 }}
                        transition={{
                          duration: 0.18,
                          delay: idx * 0.03,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        className="inline-block"
                      >
                        {digit}
                      </motion.span>
                    </AnimatePresence>
                  </div>
                ))}
              </div>
              <Button
                variant="secondary"
                size="md"
                className="h-[46px] px-3.5 text-[14px] shrink-0"
                loading={busyControl === 'pin-regen'}
                onClick={onRegeneratePIN}
              >
                <ArrowClockwise size={17} aria-hidden="true" />
                {dict.pairing.regenerate}
              </Button>
            </div>
          ) : (
            <p className="mt-2.5 text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
              {dict.pairing.pinOffHint}
            </p>
          )}
        </div>

        <div className="p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Lightning
                size={19}
                weight="fill"
                className="text-[var(--accent-signal)]"
                aria-hidden="true"
              />
              <h2 className="text-[15.5px] font-bold text-[var(--text-primary)]">
                {dict.pairing.ephemeralTitle}
              </h2>
            </div>
            <TactileSwitch
              checked={ephemeral}
              disabled={busyControl === 'ephemeral'}
              onCheckedChange={onToggleEphemeral}
              ariaLabel={dict.pairing.ephemeralSwitchAriaLabel}
            />
          </div>
          <p className="mt-2 text-[14px] text-[var(--text-secondary)]">
            {dict.pairing.ephemeralSubtitle}
          </p>
        </div>
      </section>
    </aside>
  );
}
