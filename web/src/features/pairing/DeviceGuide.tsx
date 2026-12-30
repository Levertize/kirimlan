import * as React from 'react';
import { Dialog } from '@base-ui/react/dialog';
import {
  AndroidLogo,
  AppleLogo,
  ArrowLeft,
  CaretDown,
  CaretRight,
  DeviceMobile,
  Devices,
  LinuxLogo,
  ShieldWarning,
  WindowsLogo,
  X,
} from '@phosphor-icons/react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { TransitionPanel } from '@/components/ui/TransitionPanel';
import { useI18n, type DeviceGuideId } from '@/lib/i18n';
import { cn } from '@/lib/utils';

export type DeviceId = DeviceGuideId;

type DeviceIconComponent = React.ComponentType<{
  size?: number;
  weight?: 'regular' | 'bold' | 'fill' | 'duotone';
  className?: string;
  'aria-hidden'?: boolean;
}>;

const DEVICE_ICONS: Record<DeviceId, DeviceIconComponent> = {
  ios: DeviceMobile,
  android: AndroidLogo,
  windows: WindowsLogo,
  macos: AppleLogo,
  linux: LinuxLogo,
};

function detectCurrentDevice(): DeviceId | null {
  if (typeof navigator === 'undefined') return null;
  const ua = navigator.userAgent || '';
  const platform = navigator.platform || '';
  const maxTouchPoints = navigator.maxTouchPoints || 0;

  if (/iPad|iPhone|iPod/i.test(ua) || (platform === 'MacIntel' && maxTouchPoints > 1)) {
    return 'ios';
  }
  if (/Android/i.test(ua)) {
    return 'android';
  }
  if (/Win/i.test(ua) || /Win/i.test(platform)) {
    return 'windows';
  }
  if (/Mac/i.test(ua) || /Mac/i.test(platform)) {
    return 'macos';
  }
  if (/Linux|X11/i.test(ua) || /Linux/i.test(platform)) {
    return 'linux';
  }
  return null;
}

export interface DeviceGuideProps {
  initialDevice?: DeviceId | null;
  compact?: boolean;
  className?: string;
}

export function DeviceGuide({
  initialDevice = null,
  compact = false,
  className,
}: DeviceGuideProps) {
  const { dict } = useI18n();
  const devices = dict.deviceGuides;
  const [selectedDevice, setSelectedDevice] = React.useState<DeviceId | null>(initialDevice);
  const [troubleshootOpen, setTroubleshootOpen] = React.useState(false);
  const detectedDevice = React.useMemo(() => detectCurrentDevice(), []);
  const prefersReducedMotion = useReducedMotion();
  const troubleshootId = React.useId();

  const handleSelectDevice = React.useCallback((id: DeviceId | null) => {
    setSelectedDevice(id);
    setTroubleshootOpen(false);
  }, []);

  const activeIndex = React.useMemo(() => {
    if (!selectedDevice) return 0;
    const idx = devices.findIndex((item) => item.id === selectedDevice);
    return idx >= 0 ? idx + 1 : 0;
  }, [selectedDevice, devices]);

  const panelTransition = React.useMemo(
    () =>
      prefersReducedMotion
        ? { duration: 0.01 }
        : { duration: 0.18, ease: [0.2, 0, 0, 1] as const },
    [prefersReducedMotion],
  );

  const panels: React.ReactNode[] = [
    <div key="overview" className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className={cn('font-semibold text-[var(--text-primary)]', compact ? 'text-[13.5px]' : 'text-[14.5px]')}>
            {dict.deviceGuide.selectTitle}
          </h2>
          <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
            {dict.deviceGuide.selectSubtitle}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2" role="list" aria-label={dict.deviceGuide.supportedDevicesAriaLabel}>
        {devices.map((device) => {
          const Icon = DEVICE_ICONS[device.id];
          const isCurrent = detectedDevice === device.id;

          return (
            <button
              key={device.id}
              type="button"
              onClick={() => handleSelectDevice(device.id)}
              className={cn(
                'group flex min-h-[48px] w-full items-center justify-between gap-3 rounded-[12px] border px-3 py-2.5 text-left transition-[background-color,border-color,transform,box-shadow] duration-150 active:scale-[0.99]',
                isCurrent
                  ? 'border-[var(--accent-signal-border)] bg-[var(--bg-surface)] shadow-[var(--shadow-control)] hover:bg-[var(--accent-signal-soft)]/55'
                  : 'border-[var(--border-control)] bg-[var(--bg-surface)] shadow-[var(--shadow-control)] hover:border-[var(--border-dashed)] hover:bg-[var(--bg-inset)]',
              )}
            >
              <span className="flex min-w-0 items-center gap-3">
                <span
                  className={cn(
                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border transition-colors',
                    isCurrent
                      ? 'border-[var(--accent-signal-border)] bg-[var(--accent-signal-soft)] text-[var(--accent-signal)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-inset)] text-[var(--text-primary)] group-hover:bg-[var(--bg-surface)]',
                  )}
                >
                  <Icon size={19} weight="bold" aria-hidden={true} />
                </span>
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                      {device.name}
                    </span>
                    {isCurrent && (
                      <span className="inline-flex items-center rounded-full border border-[var(--accent-signal-border)] bg-[var(--accent-signal-soft)] px-2 py-0.5 text-[11px] font-semibold leading-none text-[var(--status-danger-text)]">
                        {dict.deviceGuide.thisDeviceBadge}
                      </span>
                    )}
                  </span>
                  <span className="mt-0.5 block text-[12px] text-[var(--text-secondary)]">
                    {device.roleLabel}
                  </span>
                </span>
              </span>

              <CaretRight
                size={16}
                weight="bold"
                aria-hidden={true}
                className="shrink-0 text-[var(--text-muted)] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[var(--text-primary)]"
              />
            </button>
          );
        })}
      </div>
    </div>,

    ...devices.map((device) => {
      const DeviceIcon = DEVICE_ICONS[device.id];
      const isCurrent = detectedDevice === device.id;

      return (
        <div key={device.id} className="space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => handleSelectDevice(null)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] border border-[var(--border-control)] bg-[var(--bg-surface)] px-3 text-[13px] font-medium text-[var(--text-primary)] shadow-[var(--shadow-control)] transition-colors hover:bg-[var(--bg-inset)] active:scale-[0.99]"
            >
              <ArrowLeft size={15} weight="bold" aria-hidden={true} />
              <span>{dict.deviceGuide.allDevices}</span>
            </button>

            {isCurrent && (
              <span className="inline-flex items-center rounded-full border border-[var(--accent-signal-border)] bg-[var(--accent-signal-soft)] px-2.5 py-1 text-[11.5px] font-semibold text-[var(--status-danger-text)]">
                {dict.deviceGuide.thisDeviceBadge}
              </span>
            )}
          </div>

          <div
            role="tablist"
            aria-label={dict.deviceGuide.switchTablistAriaLabel}
            className="flex flex-wrap gap-1.5"
          >
            {devices.map((tab) => {
              const TabIcon = DEVICE_ICONS[tab.id];
              const active = tab.id === device.id;

              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleSelectDevice(tab.id)}
                  className={cn(
                    'inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] border px-2.5 text-[12.5px] font-medium transition-colors active:scale-[0.99]',
                    active
                      ? 'border-[var(--accent-signal-border)] bg-[var(--accent-signal-soft)] font-semibold text-[var(--status-danger-text)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-control)] hover:bg-[var(--bg-inset)] hover:text-[var(--text-primary)]',
                  )}
                >
                  <TabIcon
                    size={15}
                    weight={active ? 'bold' : 'regular'}
                    aria-hidden={true}
                    className={active ? 'text-[var(--accent-signal)]' : undefined}
                  />
                  <span>{tab.shortName}</span>
                </button>
              );
            })}
          </div>

          <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-3.5">
            <div className="flex items-start gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[var(--accent-signal-border)] bg-[var(--accent-signal-soft)] text-[var(--accent-signal)]">
                <DeviceIcon size={19} weight="bold" aria-hidden={true} />
              </div>
              <div className="min-w-0">
                <h3 className="text-[14.5px] font-semibold leading-snug text-[var(--text-primary)]">
                  {device.name}
                </h3>
                <p className="mt-0.5 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
                  {device.summary}
                </p>
              </div>
            </div>

            <ol className="mt-3.5 space-y-2.5">
              {device.steps.map((step, index) => (
                <li
                  key={`${device.id}-step-${index}`}
                  className="flex items-start gap-2.5 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2.5"
                >
                  <span
                    aria-hidden="true"
                    className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--accent-signal-soft)] text-[11.5px] font-bold tabular-nums text-[var(--status-danger-text)]"
                  >
                    {index + 1}
                  </span>
                  <div className="min-w-0 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
                    <p className="font-semibold text-[var(--text-primary)]">{step.title}</p>
                    <p className="mt-0.5">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>

            <div className="mt-3 border-t border-[var(--border-subtle)] pt-3">
              <button
                type="button"
                aria-expanded={troubleshootOpen}
                aria-controls={troubleshootId}
                onClick={() => setTroubleshootOpen((prev) => !prev)}
                className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-left text-[12.5px] font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--border-control)] hover:bg-[var(--bg-elevated)]"
              >
                <span className="flex items-center gap-2">
                  <ShieldWarning
                    size={16}
                    weight="bold"
                    aria-hidden={true}
                    className="shrink-0 text-[var(--accent-signal)]"
                  />
                  <span>{device.troubleshootingTitle}</span>
                </span>
                <CaretDown
                  size={15}
                  weight="bold"
                  aria-hidden={true}
                  className={cn(
                    'shrink-0 text-[var(--text-muted)] transition-transform duration-150',
                    troubleshootOpen && 'rotate-180 text-[var(--text-primary)]',
                  )}
                />
              </button>

              <AnimatePresence initial={false}>
                {troubleshootOpen && (
                  <motion.div
                    id={troubleshootId}
                    initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                    transition={panelTransition}
                    className="overflow-hidden"
                  >
                    <ul className="mt-2 space-y-2 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2.5 text-[12px] leading-relaxed text-[var(--text-secondary)]">
                      {device.troubleshootingTips.map((tip, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span
                            aria-hidden="true"
                            className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-signal)]"
                          />
                          <span>{tip}</span>
                        </li>
                      ))}
                    </ul>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      );
    }),
  ];

  return (
    <section
      aria-label={dict.deviceGuide.sectionAriaLabel}
      className={cn('w-full', className)}
    >
      <TransitionPanel activeIndex={activeIndex} transition={panelTransition}>
        {panels}
      </TransitionPanel>
    </section>
  );
}

export interface DeviceGuideDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function DeviceGuideDialog({ open, onOpenChange }: DeviceGuideDialogProps) {
  const { dict } = useI18n();

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/40 transition-opacity" />
        <Dialog.Viewport className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <Dialog.Popup className="slim-scroll max-h-[88dvh] w-full max-w-[520px] overflow-y-auto rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5 shadow-[0_16px_40px_rgba(0,0,0,0.18)]">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--accent-signal-soft)] text-[var(--accent-signal)]">
                  <Devices size={20} weight="bold" aria-hidden={true} />
                </div>
                <div>
                  <Dialog.Title className="text-[16px] font-semibold text-[var(--text-primary)]">
                    {dict.deviceGuide.dialogTitle}
                  </Dialog.Title>
                  <Dialog.Description className="mt-0.5 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                    {dict.deviceGuide.dialogDescription}
                  </Dialog.Description>
                </div>
              </div>

              <Dialog.Close
                aria-label={dict.deviceGuide.closeDialogAriaLabel}
                className="inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-[11px] border border-[var(--border-control)] bg-[var(--bg-surface)] text-[var(--text-secondary)] shadow-[var(--shadow-control)] transition-colors hover:bg-[var(--bg-inset)] hover:text-[var(--text-primary)] active:scale-[0.99]"
              >
                <X size={18} weight="bold" aria-hidden={true} />
              </Dialog.Close>
            </div>

            <div className="mt-4 border-t border-[var(--border-subtle)] pt-4">
              <DeviceGuide />
            </div>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
