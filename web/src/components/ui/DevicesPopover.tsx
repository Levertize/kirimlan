import { Popover } from '@base-ui/react/popover';
import { DeviceMobile, Laptop } from '@phosphor-icons/react';
import { useI18n } from '@/lib/i18n';
import type { PeerInfo } from '@/lib/types';

interface DevicesPopoverProps {
  peers: PeerInfo[];
  connected: boolean;
}

export function DevicesPopover({ peers, connected }: DevicesPopoverProps) {
  const { dict } = useI18n();
  const count = peers.length;
  const label = dict.devices.devicesConnected(count);

  return (
    <Popover.Root>
      <Popover.Trigger
        className="inline-flex items-center gap-2 rounded-lg px-2 py-1 text-[13.5px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-inset)]"
        aria-label={dict.devices.triggerAriaLabel(count)}
      >
        <span
          className="h-[8px] w-[8px] rounded-full shrink-0"
          style={{
            backgroundColor: connected ? 'var(--status-success)' : 'var(--accent-signal)',
          }}
          aria-hidden="true"
        />
        <span className="tabular-nums">{label}</span>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Positioner sideOffset={8} align="start" className="z-50">
          <Popover.Popup className="w-[280px] rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 shadow-[0_8px_24px_rgba(0,0,0,0.12)]">
            <Popover.Title className="text-[13px] font-semibold text-[var(--text-primary)] mb-2">
              {dict.devices.title(count)}
            </Popover.Title>
            {count === 0 ? (
              <p className="text-[12.5px] text-[var(--text-secondary)]">
                {dict.devices.empty}
              </p>
            ) : (
              <ul className="space-y-1.5">
                {peers.map((peer) => (
                  <li
                    key={peer.id}
                    className="flex items-center justify-between gap-2 rounded-[10px] bg-[var(--bg-inset)] px-2.5 py-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {peer.role === 'host' ? (
                        <Laptop size={16} className="shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
                      ) : (
                        <DeviceMobile size={16} className="shrink-0 text-[var(--accent-signal)]" aria-hidden="true" />
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium text-[var(--text-primary)]">
                          {peer.label}
                        </p>
                        <p className="text-[11.5px] text-[var(--text-secondary)] tabular-nums">
                          {dict.devices.joined(dict.relativeTime(peer.connectedAt))}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-md border border-[var(--border-control)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                      {dict.common.roleLabel(peer.role)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
