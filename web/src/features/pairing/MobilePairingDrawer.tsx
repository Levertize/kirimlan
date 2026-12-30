import { Drawer } from 'vaul';
import { DeviceMobile, Laptop, QrCode, Question, X } from '@phosphor-icons/react';
import { PairingInspector } from './PairingInspector';
import { useI18n } from '@/lib/i18n';
import type { InterfaceInfo, PeerInfo } from '@/lib/types';

interface MobilePairingDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isHost: boolean;
  lanUrl: string;
  displayUrl: string;
  interfaces: InterfaceInfo[];
  pinEnabled: boolean;
  pinCode: string;
  ephemeral: boolean;
  saveDir: string;
  peers: PeerInfo[];
  busyControl: string | null;
  onSelectInterface: (ip: string) => void;
  onTogglePIN: (enabled: boolean) => void;
  onRegeneratePIN: () => void;
  onToggleEphemeral: (enabled: boolean) => void;
  onCopiedUrl?: () => void;
  onOpenGuide?: () => void;
}

export function MobilePairingDrawer({
  open,
  onOpenChange,
  isHost,
  lanUrl,
  displayUrl,
  interfaces,
  pinEnabled,
  pinCode,
  ephemeral,
  saveDir,
  peers,
  busyControl,
  onSelectInterface,
  onTogglePIN,
  onRegeneratePIN,
  onToggleEphemeral,
  onCopiedUrl,
  onOpenGuide,
}: MobilePairingDrawerProps) {
  const { dict } = useI18n();

  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-black/45" />
        <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 flex max-h-[88dvh] flex-col rounded-t-[20px] border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] shadow-[0_-12px_32px_rgba(0,0,0,0.2)]">
          <div className="flex justify-center pt-3 pb-1">
            <Drawer.Handle className="h-1.5 w-12 rounded-full bg-[var(--border-control)]" />
          </div>

          <div className="flex items-center justify-between px-4 pb-3 pt-1">
            <div className="flex items-center gap-2">
              <QrCode size={19} className="text-[var(--accent-signal)]" aria-hidden="true" />
              <Drawer.Title className="text-[16px] font-bold text-[var(--text-primary)]">
                {isHost ? dict.drawer.hostTitle : dict.drawer.peerTitle}
              </Drawer.Title>
            </div>
            <Drawer.Close
              aria-label={dict.drawer.closeAriaLabel}
              className="flex h-10 w-10 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-inset)] hover:text-[var(--text-primary)]"
            >
              <X size={19} aria-hidden="true" />
            </Drawer.Close>
          </div>

          <Drawer.Description className="sr-only">
            {dict.drawer.srDescription}
          </Drawer.Description>

          <div className="slim-scroll overflow-y-auto px-4 pb-6 space-y-4">
            {isHost ? (
              <PairingInspector
                lanUrl={lanUrl}
                displayUrl={displayUrl}
                interfaces={interfaces}
                pinEnabled={pinEnabled}
                pinCode={pinCode}
                ephemeral={ephemeral}
                busyControl={busyControl}
                onSelectInterface={onSelectInterface}
                onTogglePIN={onTogglePIN}
                onRegeneratePIN={onRegeneratePIN}
                onToggleEphemeral={onToggleEphemeral}
                onCopiedUrl={onCopiedUrl}
                onOpenGuide={onOpenGuide}
              />
            ) : (
              <div className="card-panel p-4 space-y-2.5">
                <p className="text-[14.5px] font-semibold text-[var(--text-primary)]">
                  {dict.drawer.connectedViaWifi}
                </p>
                <p className="text-[13.5px] text-[var(--text-secondary)]">
                  {dict.drawer.peerStreamInfo(ephemeral, saveDir)}
                </p>
                <p className="text-[13px] text-[var(--text-secondary)]">
                  {dict.drawer.pinProtectionLabel}{' '}
                  <strong className="text-[var(--text-primary)]">
                    {pinEnabled ? dict.drawer.pinEnabled : dict.drawer.pinOff}
                  </strong>
                </p>
                {onOpenGuide && (
                  <button
                    type="button"
                    onClick={onOpenGuide}
                    className="mt-1 inline-flex h-[40px] items-center gap-1.5 rounded-[10px] border border-[var(--border-control)] bg-[var(--bg-surface)] px-3 text-[13px] font-medium text-[var(--text-secondary)] shadow-[var(--shadow-control)] transition-colors hover:bg-[var(--bg-inset)] hover:text-[var(--text-primary)] active:scale-[0.99]"
                  >
                    <Question size={16} aria-hidden="true" />
                    <span>{dict.drawer.connectionGuide}</span>
                  </button>
                )}
              </div>
            )}

            <div className="card-panel p-4">
              <p className="text-[14.5px] font-semibold text-[var(--text-primary)] mb-2.5">
                {dict.devices.title(peers.length)}
              </p>
              <ul className="space-y-2">
                {peers.map((peer) => (
                  <li
                    key={peer.id}
                    className="flex items-center justify-between gap-2 rounded-[10px] bg-[var(--bg-inset)] px-3 py-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {peer.role === 'host' ? (
                        <Laptop size={17} className="shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
                      ) : (
                        <DeviceMobile size={17} className="shrink-0 text-[var(--accent-signal)]" aria-hidden="true" />
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-[13.5px] font-medium text-[var(--text-primary)]">
                          {peer.label}
                        </p>
                        <p className="text-[12px] text-[var(--text-secondary)] tabular-nums">
                          {dict.devices.joined(dict.relativeTime(peer.connectedAt))}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-md border border-[var(--border-control)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-semibold uppercase text-[var(--text-secondary)]">
                      {dict.common.roleLabel(peer.role)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
