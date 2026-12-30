import * as React from 'react';
import {
  ClipboardText,
  FolderOpen,
  Graph,
  QrCode,
  Question,
  SignOut,
  WifiSlash,
} from '@phosphor-icons/react';
import { MotionConfig } from 'motion/react';
import { Toaster, toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { DevicesPopover } from '@/components/ui/DevicesPopover';
import { EndSessionDialog } from '@/components/ui/EndSessionDialog';
import { FooterCredit } from '@/components/ui/FooterCredit';
import { LogoMark } from '@/components/ui/Logo';
import { SoundNotifyControls } from '@/components/ui/SoundNotifyControls';
import { ThemeToggle, type ThemeMode } from '@/components/ui/ThemeToggle';
import { TransitionPanel } from '@/components/ui/TransitionPanel';
import { SharedClipboardCard } from '@/features/clipboard/SharedClipboardCard';
import { ActiveTransferCard } from '@/features/files/ActiveTransferCard';
import { DropzoneCard } from '@/features/files/DropzoneCard';
import { FilePreviewDialog } from '@/features/files/FilePreviewDialog';
import { TransferQueueCard } from '@/features/files/TransferQueueCard';
import { DeviceGuideDialog } from '@/features/pairing/DeviceGuide';
import { MobilePairingDrawer } from '@/features/pairing/MobilePairingDrawer';
import { PairingInspector } from '@/features/pairing/PairingInspector';
import { PinGate } from '@/features/pairing/PinGate';
import {
  ApiError,
  cancelServerTransfer,
  claimLocalHost,
  deleteFile,
  getSession,
  pairSession,
  restoreFile,
  setHostEphemeral,
  setHostInterface,
  setHostPIN,
  shutdownHost,
  uploadFileWithProgress,
  type UploadHandle,
} from '@/lib/api';
import {
  isNotificationsEnabled,
  sendBrowserNotification,
  setNotificationsEnabled,
} from '@/lib/notifications';
import { LangToggle, useI18n, type Translations } from '@/lib/i18n';
import { isSoundEnabled, playSound, setSoundEnabled } from '@/lib/sound';
import type { ClipboardItem, FileItem, PeerInfo, SessionInfo, TransferProgress } from '@/lib/types';
import { useKirimLANSocket } from '@/lib/useKirimLANSocket';
import { cn, copyText, formatBytes } from '@/lib/utils';

type AppPhase = 'loading' | 'pin-gate' | 'missing-token' | 'session-closed' | 'ready';
type GateErrorState = string | { key: keyof Translations['errors'] } | null;
type ClipboardUndoKind = 'delete' | 'clear' | null;

function readStoredTheme(): ThemeMode {
  try {
    return localStorage.getItem('kirimlan-theme') === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function applyThemeToDOM(mode: ThemeMode) {
  document.documentElement.classList.toggle('dark', mode === 'dark');
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute('content', mode);
  }
  try {
    localStorage.setItem('kirimlan-theme', mode);
  } catch {
    // Ignore storage restriction errors.
  }
}

export function App() {
  const { dict } = useI18n();
  const dictRef = React.useRef(dict);
  dictRef.current = dict;

  const [theme, setTheme] = React.useState<ThemeMode>(readStoredTheme);
  const [phase, setPhase] = React.useState<AppPhase>('loading');
  const [session, setSession] = React.useState<SessionInfo | null>(null);
  const [pendingToken, setPendingToken] = React.useState<string>('');
  const [gateError, setGateError] = React.useState<GateErrorState>(null);
  const [retryAfterSec, setRetryAfterSec] = React.useState(0);
  const [submittingPin, setSubmittingPin] = React.useState(false);
  const [canClaimHost, setCanClaimHost] = React.useState(false);
  const [claimingHost, setClaimingHost] = React.useState(false);

  const [mobileTab, setMobileTab] = React.useState<0 | 1>(0);
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [guideOpen, setGuideOpen] = React.useState(false);
  const [endDialogOpen, setEndDialogOpen] = React.useState(false);
  const [endingSession, setEndingSession] = React.useState(false);
  const [busyControl, setBusyControl] = React.useState<string | null>(null);
  const [removingId, setRemovingId] = React.useState<string | null>(null);
  const [restoringId, setRestoringId] = React.useState<string | null>(null);
  const [previewFile, setPreviewFile] = React.useState<FileItem | null>(null);
  const [clipboardUndoKind, setClipboardUndoKind] = React.useState<ClipboardUndoKind>(null);
  const [soundEnabled, setSoundEnabledState] = React.useState<boolean>(() => isSoundEnabled());
  const [notifyEnabled, setNotifyEnabledState] = React.useState<boolean>(() =>
    isNotificationsEnabled(),
  );

  const [localUploads, setLocalUploads] = React.useState<Record<string, TransferProgress>>({});
  const uploadHandlesRef = React.useRef<Record<string, UploadHandle>>({});
  const locallyRestoredIdsRef = React.useRef<Set<string>>(new Set());

  React.useEffect(() => {
    applyThemeToDOM(theme);
  }, [theme]);

  React.useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'kirimlan-theme' && (e.newValue === 'light' || e.newValue === 'dark')) {
        setTheme(e.newValue);
      } else if (e.key === 'kirimlan-sound') {
        setSoundEnabledState(isSoundEnabled());
      } else if (e.key === 'kirimlan-notifications') {
        setNotifyEnabledState(isNotificationsEnabled());
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const toggleTheme = React.useCallback(() => {
    playSound('click');
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const handleToggleSound = React.useCallback(() => {
    setSoundEnabledState((prev) => {
      const next = !prev;
      setSoundEnabled(next);
      return next;
    });
  }, []);

  const handleToggleNotify = React.useCallback(() => {
    setNotifyEnabledState((prev) => {
      const next = !prev;
      setNotificationsEnabled(next);
      return next;
    });
  }, []);

  const handleOpenGuide = React.useCallback(() => {
    playSound('click');
    setDrawerOpen(false);
    setGuideOpen(true);
  }, []);

  const bootstrapSession = React.useCallback(async () => {
    setPhase('loading');
    setGateError(null);
    setRetryAfterSec(0);

    const params = new URLSearchParams(window.location.search);
    const urlToken = params.get('h') || params.get('t') || '';
    if (urlToken) {
      setPendingToken(urlToken);
    }

    try {
      const current = await getSession();
      setCanClaimHost(Boolean(current.canClaimHost));
      if (current.authenticated) {
        if (urlToken) {
          window.history.replaceState({}, '', window.location.pathname);
        }
        setSession(current);
        setPhase('ready');
        return;
      }

      if (!urlToken) {
        setPhase('missing-token');
        return;
      }

      try {
        const paired = await pairSession(urlToken);
        window.history.replaceState({}, '', window.location.pathname);
        setSession(paired);
        setPhase('ready');
      } catch (err) {
        if (err instanceof ApiError) {
          if (err.code === 'PIN_REQUIRED') {
            setPhase('pin-gate');
            return;
          }
          if (err.code === 'RATE_LIMITED') {
            setRetryAfterSec(err.retryAfterSeconds);
            setGateError(err.message);
            setPhase('pin-gate');
            return;
          }
          if (err.code === 'SESSION_CLOSED') {
            setGateError(err.message);
            setPhase('session-closed');
            return;
          }
          setGateError(err.message);
        } else {
          setGateError({ key: 'hostUnreachable' });
        }
        setPhase('missing-token');
      }
    } catch (err) {
      if (err instanceof ApiError && err.code === 'SESSION_CLOSED') {
        setGateError(err.message);
        setPhase('session-closed');
      } else {
        setGateError({ key: 'hostUnreachableWifi' });
        setPhase('missing-token');
      }
    }
  }, []);

  React.useEffect(() => {
    void bootstrapSession();
  }, [bootstrapSession]);

  const handleSessionConfig = React.useCallback(
    (cfg: { pinRequired: boolean; ephemeral: boolean; saveDir: string }) => {
      setSession((prev) =>
        prev
          ? {
              ...prev,
              pinRequired: cfg.pinRequired,
              ephemeral: cfg.ephemeral,
              saveDir: cfg.saveDir,
            }
          : prev,
      );
    },
    [],
  );

  const handleSessionClosed = React.useCallback((reason: string) => {
    playSound('alert');
    sendBrowserNotification(dictRef.current.notifications.sessionEndedTitle, {
      body: reason,
      tag: 'kirimlan-session',
    });
    setGateError(reason);
    setPhase('session-closed');
    setEndDialogOpen(false);
    setDrawerOpen(false);
    setGuideOpen(false);
    setPreviewFile(null);
  }, []);

  const handleFileAddedFromSocket = React.useCallback((file: FileItem) => {
    if (locallyRestoredIdsRef.current.has(file.id)) {
      locallyRestoredIdsRef.current.delete(file.id);
      return;
    }
    playSound('file');
    toast.success(dictRef.current.toasts.fileReady(file.name));
    sendBrowserNotification(dictRef.current.notifications.fileReceivedTitle, {
      body: dictRef.current.notifications.fileReceivedBody(
        file.name,
        formatBytes(file.size),
        file.uploadedBy,
      ),
      tag: 'kirimlan-file',
    });
  }, []);

  const handleClipboardAddedFromSocket = React.useCallback((item: ClipboardItem) => {
    playSound('clipboard');
    const preview = item.text.length > 72 ? `${item.text.slice(0, 72)}...` : item.text;
    toast(dictRef.current.toasts.clipboardFrom(item.senderLabel), {
      description: preview,
      action: {
        label: dictRef.current.common.copy,
        onClick: () => {
          void copyText(item.text).then((ok) => {
            if (ok) {
              playSound('copy');
              toast.success(dictRef.current.toasts.copiedToClipboard);
            } else {
              toast.error(dictRef.current.toasts.copyAutoFailed);
            }
          });
        },
      },
    });
    sendBrowserNotification(dictRef.current.notifications.clipboardTitle, {
      body: `${item.senderLabel}: ${item.text.slice(0, 120)}`,
      tag: 'kirimlan-clipboard',
    });
  }, []);

  const handlePeerJoinedFromSocket = React.useCallback((peer: PeerInfo) => {
    playSound('join');
    toast(dictRef.current.toasts.peerJoined(peer.label));
    sendBrowserNotification(dictRef.current.notifications.deviceConnectedTitle, {
      body: dictRef.current.notifications.deviceConnectedBody(peer.label),
      tag: 'kirimlan-peer',
    });
  }, []);

  const handlePeerLeftFromSocket = React.useCallback((peer: PeerInfo | { id: string }) => {
    const label = 'label' in peer && peer.label ? peer.label : dictRef.current.devices.unknownDevice;
    toast.info(dictRef.current.toasts.peerLeft(label));
  }, []);

  const socket = useKirimLANSocket({
    enabled: phase === 'ready',
    onSessionConfig: handleSessionConfig,
    onSessionClosed: handleSessionClosed,
    onFileAdded: handleFileAddedFromSocket,
    onClipboardAdded: handleClipboardAddedFromSocket,
    onPeerJoined: handlePeerJoinedFromSocket,
    onPeerLeft: handlePeerLeftFromSocket,
  });

  const handleClaimHost = async () => {
    setClaimingHost(true);
    setGateError(null);
    try {
      const hostSession = await claimLocalHost();
      setSession(hostSession);
      setCanClaimHost(false);
      setPhase('ready');
    } catch (err) {
      setGateError(err instanceof Error ? err.message : { key: 'claimHostFailed' });
    } finally {
      setClaimingHost(false);
    }
  };

  const handlePinSubmit = async (pin: string) => {
    setSubmittingPin(true);
    setGateError(null);
    setRetryAfterSec(0);
    try {
      const paired = await pairSession(pendingToken, pin);
      window.history.replaceState({}, '', window.location.pathname);
      setSession(paired);
      setPhase('ready');
    } catch (err) {
      if (err instanceof ApiError) {
        setGateError(err.message);
        if (err.code === 'RATE_LIMITED') {
          setRetryAfterSec(err.retryAfterSeconds);
        } else if (err.code === 'SESSION_CLOSED') {
          setPhase('session-closed');
        }
      } else {
        setGateError({ key: 'verifyPinError' });
      }
    } finally {
      setSubmittingPin(false);
    }
  };

  const handleUploadFiles = React.useCallback(
    (selectedFiles: File[]) => {
      const isHost = session?.role === 'host';
      for (const file of selectedFiles) {
        const localId = `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const initial: TransferProgress = {
          id: localId,
          name: file.name,
          size: file.size,
          bytesTransferred: 0,
          percent: 0,
          speedBps: 0,
          etaSeconds: 0,
          direction: isHost ? 'tx' : 'rx',
          fromLabel: session?.deviceName || dictRef.current.deviceGuide.thisDeviceBadge,
          state: 'active',
          local: true,
        };

        setLocalUploads((prev) => ({ ...prev, [localId]: initial }));

        const handle = uploadFileWithProgress(file, (loaded, total, speedBps, etaSeconds) => {
          const pct = total > 0 ? Math.min(99, Math.round((loaded * 100) / total)) : 0;
          setLocalUploads((prev) => {
            const existing = prev[localId];
            if (!existing) return prev;
            return {
              ...prev,
              [localId]: {
                ...existing,
                bytesTransferred: loaded,
                size: total,
                percent: pct,
                speedBps,
                etaSeconds,
              },
            };
          });
        });

        uploadHandlesRef.current[localId] = handle;

        handle.promise
          .then(() => {
            delete uploadHandlesRef.current[localId];
            setLocalUploads((prev) => {
              const next = { ...prev };
              delete next[localId];
              return next;
            });
          })
          .catch((err) => {
            delete uploadHandlesRef.current[localId];
            setLocalUploads((prev) => {
              const next = { ...prev };
              delete next[localId];
              return next;
            });
            if (err instanceof ApiError && err.code === 'TRANSFER_CANCELED') {
              playSound('alert');
              toast.info(dictRef.current.toasts.canceledTransfer(file.name));
            } else {
              playSound('alert');
              const msg =
                err instanceof Error ? err.message : dictRef.current.toasts.uploadFailed(file.name);
              toast.error(msg);
            }
          });
      }
    },
    [session?.deviceName, session?.role],
  );

  const handleCancelTransfer = async (transfer: TransferProgress) => {
    if (transfer.local) {
      const handle = uploadHandlesRef.current[transfer.id];
      if (handle) {
        handle.abort();
      }
      return;
    }
    try {
      await cancelServerTransfer(transfer.id);
      playSound('alert');
      toast.info(dictRef.current.toasts.canceledTransfer(transfer.name));
    } catch {
      playSound('alert');
      toast.error(dictRef.current.toasts.transferAlreadyDone);
    }
  };

  const handleRestoreFile = React.useCallback(async (file: FileItem) => {
    setRestoringId(file.id);
    locallyRestoredIdsRef.current.add(file.id);
    try {
      await restoreFile(file.id);
      playSound('file');
      toast.success(dictRef.current.toasts.restoredFile(file.name));
      window.setTimeout(() => {
        locallyRestoredIdsRef.current.delete(file.id);
      }, 3000);
    } catch (err) {
      locallyRestoredIdsRef.current.delete(file.id);
      toast.error(err instanceof Error ? err.message : dictRef.current.toasts.restoreFileFailed);
    } finally {
      setRestoringId(null);
    }
  }, []);

  const handleRemoveFile = async (file: FileItem) => {
    setRemovingId(file.id);
    try {
      await deleteFile(file.id);
      setPreviewFile((prev) => (prev?.id === file.id ? null : prev));
      playSound('click');
      toast(dictRef.current.toasts.removedFile(file.name), {
        action: {
          label: dictRef.current.common.undo,
          onClick: () => {
            void handleRestoreFile(file);
          },
        },
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : dictRef.current.toasts.removeFileFailed);
    } finally {
      setRemovingId(null);
    }
  };

  const handleUndoClipboard = React.useCallback(() => {
    const ok = socket.restoreClipboard();
    if (!ok) {
      toast.error(dictRef.current.toasts.wsReconnecting);
      return;
    }
    playSound('clipboard');
    toast.success(dictRef.current.toasts.restoredClipboard);
  }, [socket]);

  const handleDeleteClipboardItem = React.useCallback(
    (item: ClipboardItem) => {
      const ok = socket.deleteClipboardItem(item.id);
      if (!ok) {
        toast.error(dictRef.current.toasts.wsReconnecting);
        return;
      }
      setClipboardUndoKind('delete');
      playSound('click');
      toast(dictRef.current.toasts.removedClipboardSnippet, {
        action: {
          label: dictRef.current.common.undo,
          onClick: () => handleUndoClipboard(),
        },
      });
    },
    [socket, handleUndoClipboard],
  );

  const handleClearClipboard = React.useCallback(() => {
    const ok = socket.clearClipboard();
    if (!ok) {
      toast.error(dictRef.current.toasts.wsReconnecting);
      return;
    }
    setClipboardUndoKind('clear');
    playSound('click');
    toast(dictRef.current.toasts.clearedClipboardHistory, {
      action: {
        label: dictRef.current.common.undo,
        onClick: () => handleUndoClipboard(),
      },
    });
  }, [socket, handleUndoClipboard]);

  const handleTogglePIN = async (enabled: boolean) => {
    setBusyControl('pin');
    try {
      const res = await setHostPIN(enabled);
      setSession((prev) =>
        prev ? { ...prev, pinRequired: res.enabled, pin: res.pin } : prev,
      );
      playSound('pin');
      toast.success(
        res.enabled
          ? dictRef.current.toasts.pinEnabledToast(res.pin)
          : dictRef.current.toasts.pinDisabledToast,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : dictRef.current.toasts.pinUpdateFailed);
    } finally {
      setBusyControl(null);
    }
  };

  const handleRegeneratePIN = async () => {
    setBusyControl('pin-regen');
    try {
      const res = await setHostPIN(true);
      setSession((prev) =>
        prev ? { ...prev, pinRequired: res.enabled, pin: res.pin } : prev,
      );
      playSound('pin');
      toast.success(dictRef.current.toasts.newPinToast(res.pin));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : dictRef.current.toasts.pinRegenFailed);
    } finally {
      setBusyControl(null);
    }
  };

  const handleToggleEphemeral = async (enabled: boolean) => {
    setBusyControl('ephemeral');
    try {
      const res = await setHostEphemeral(enabled);
      setSession((prev) =>
        prev ? { ...prev, ephemeral: res.ephemeral, saveDir: res.saveDir } : prev,
      );
      playSound('click');
      toast.success(
        res.ephemeral
          ? dictRef.current.toasts.ephemeralEnabledToast
          : dictRef.current.toasts.ephemeralDisabledToast,
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : dictRef.current.toasts.ephemeralToggleFailed,
      );
    } finally {
      setBusyControl(null);
    }
  };

  const handleSelectInterface = async (ip: string) => {
    setBusyControl('interface');
    try {
      const res = await setHostInterface(ip);
      setSession((prev) =>
        prev
          ? {
              ...prev,
              lanUrl: res.lanUrl,
              displayUrl: res.displayUrl,
              interfaces: res.interfaces,
            }
          : prev,
      );
      toast.success(dictRef.current.toasts.qrUpdatedToast(ip));
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : dictRef.current.toasts.interfaceSwitchFailed,
      );
    } finally {
      setBusyControl(null);
    }
  };

  const handleConfirmEndSession = async () => {
    setEndingSession(true);
    try {
      await shutdownHost();
      playSound('alert');
      setEndDialogOpen(false);
      setGuideOpen(false);
      setGateError({ key: 'sessionEndedCleanly' });
      setPhase('session-closed');
    } catch (err) {
      playSound('alert');
      toast.error(err instanceof Error ? err.message : dictRef.current.toasts.endSessionFailed);
    } finally {
      setEndingSession(false);
    }
  };

  const mergedTransfers = React.useMemo(() => {
    const locals = Object.values(localUploads);
    const localNames = new Set(locals.map((l) => l.name));
    const remotes = socket.remoteTransfers.filter((r) => !localNames.has(r.name));
    return [...locals, ...remotes];
  }, [localUploads, socket.remoteTransfers]);

  const primaryTransfer = mergedTransfers[0] ?? null;
  const resolvedGateError = gateError
    ? typeof gateError === 'string'
      ? gateError
      : dict.errors[gateError.key]
    : null;
  const clipboardUndoLabel =
    clipboardUndoKind === 'delete'
      ? dict.toasts.removedClipboardSnippet
      : clipboardUndoKind === 'clear'
        ? dict.toasts.clearedClipboardHistory
        : '';

  return (
    <MotionConfig reducedMotion="user">
      <Toaster
        position="bottom-right"
        theme={theme}
        richColors
        closeButton
        offset={20}
        mobileOffset={14}
      />

      {phase === 'loading' && (
        <div className="flex min-h-dvh flex-col items-center justify-center bg-[var(--bg-canvas)] px-4">
          <LogoMark size={36} />
          <p className="mt-3 text-[15px] font-medium text-[var(--text-secondary)]">
            {dict.loading.connectingRoom}
          </p>
        </div>
      )}

      {(phase === 'pin-gate' || phase === 'missing-token' || phase === 'session-closed') && (
        <PinGate
          mode={phase === 'pin-gate' ? 'pin' : phase}
          canClaimHost={canClaimHost}
          claimingHost={claimingHost}
          errorMessage={resolvedGateError}
          retryAfterSeconds={retryAfterSec}
          submitting={submittingPin}
          theme={theme}
          onToggleTheme={toggleTheme}
          onSubmitPIN={handlePinSubmit}
          onClaimHost={handleClaimHost}
          onRetrySession={bootstrapSession}
        />
      )}

      {phase === 'ready' && session && (
        <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--text-primary)]">
          {/* Header matching reference-ui.jpg proportions (66px) */}
          <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-xs">
            <div className="mx-auto flex h-[66px] max-w-[1440px] items-center justify-between gap-2 px-3 sm:gap-3 sm:px-4 md:px-6">
              <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                <div className="flex items-center gap-2.5 shrink-0">
                  <LogoMark size={28} />
                  <h1 className="sr-only min-[480px]:not-sr-only text-[20px] font-bold tracking-[-0.025em] text-[var(--text-primary)]">
                    {dict.common.appName}
                  </h1>
                </div>

                {/* Desktop status only at lg+ so tablet (640-1023px) never duplicates with mobile sub-bar */}
                <div className="hidden lg:flex items-center gap-3.5">
                  <DevicesPopover
                    peers={socket.peers}
                    connected={socket.connectionState === 'connected'}
                  />
                  <span className="h-4 w-px bg-[var(--border-subtle)]" aria-hidden="true" />
                  <div className="inline-flex items-center gap-1.5 text-[14.5px] font-medium text-[var(--text-secondary)]">
                    <Graph size={17} aria-hidden="true" />
                    <span>{dict.header.localLan}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
                {/* Mobile/tablet drawer trigger for QR & Connected Devices */}
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setDrawerOpen(true)}
                  className="lg:hidden h-[40px] w-[40px] px-0 md:w-auto md:px-3"
                  aria-label={dict.header.pairAriaLabel}
                >
                  <QrCode size={18} aria-hidden="true" />
                  <span className="hidden md:inline">{dict.header.pair}</span>
                </Button>

                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleOpenGuide}
                  className="hidden sm:inline-flex h-[40px] w-[40px] px-0 lg:w-auto lg:px-3 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  aria-label={dict.header.guideAriaLabel}
                  title={dict.header.guideTitle}
                >
                  <Question size={18} aria-hidden="true" />
                  <span className="hidden lg:inline">{dict.header.guide}</span>
                </Button>

                <LangToggle onToggleSound={() => playSound('click')} />

                <SoundNotifyControls
                  soundEnabled={soundEnabled}
                  onToggleSound={handleToggleSound}
                  notifyEnabled={notifyEnabled}
                  onToggleNotify={handleToggleNotify}
                />

                <ThemeToggle theme={theme} onToggle={toggleTheme} />

                {session.role === 'host' && (
                  <Button
                    variant="end-session"
                    size="md"
                    aria-label={dict.header.endSessionAriaLabel}
                    onClick={() => setEndDialogOpen(true)}
                    className="h-[40px] w-[40px] px-0 sm:w-auto sm:px-4 text-[14.5px]"
                  >
                    <SignOut size={18} weight="bold" aria-hidden="true" />
                    <span className="hidden sm:inline">{dict.header.endSession}</span>
                  </Button>
                )}
              </div>
            </div>

            {socket.connectionState === 'reconnecting' && (
              <div
                role="status"
                className="border-t border-[var(--accent-signal-border)] bg-[var(--accent-signal-soft)] px-4 py-2 text-center text-[13px] font-medium text-[var(--status-danger-text)]"
              >
                <span className="inline-flex items-center gap-2">
                  <WifiSlash size={16} aria-hidden="true" />
                  {dict.header.reconnectingBanner}
                  <button
                    type="button"
                    onClick={socket.reconnectNow}
                    className="underline font-semibold ml-1"
                  >
                    {dict.header.retryNow}
                  </button>
                </span>
              </div>
            )}
          </header>

          {/* Desktop 2-column layout (>= 1024px) mirroring reference-ui.jpg ~68% / 32% */}
          <main className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 sm:py-6">
            <div
              className={cn(
                'hidden lg:grid gap-5 items-start',
                session.role === 'host'
                  ? 'lg:grid-cols-[minmax(0,1fr)_372px] xl:grid-cols-[minmax(0,1fr)_404px]'
                  : 'lg:grid-cols-1 max-w-[960px] mx-auto',
              )}
            >
              <div className="space-y-5 min-w-0">
                <div className="grid grid-cols-[1.35fr_1fr] gap-5 items-stretch">
                  <ActiveTransferCard
                    transfer={primaryTransfer}
                    saveDir={session.saveDir}
                    ephemeral={session.ephemeral}
                  />
                  <DropzoneCard
                    onFilesSelected={handleUploadFiles}
                    disabled={socket.connectionState === 'closed'}
                  />
                </div>

                <TransferQueueCard
                  activeTransfers={mergedTransfers}
                  files={socket.files}
                  removedFiles={socket.removedFiles}
                  onCancelTransfer={handleCancelTransfer}
                  onRemoveFile={handleRemoveFile}
                  onPreviewFile={setPreviewFile}
                  onRestoreFile={handleRestoreFile}
                  removingId={removingId}
                  restoringId={restoringId}
                />

                <SharedClipboardCard
                  items={socket.clipboard}
                  connectionState={socket.connectionState}
                  onSend={socket.pushClipboard}
                  onClear={handleClearClipboard}
                  onDeleteItem={handleDeleteClipboardItem}
                  canUndo={socket.canUndoClipboard}
                  undoLabel={clipboardUndoLabel}
                  onUndo={handleUndoClipboard}
                  onCopied={() => playSound('copy')}
                  onSent={() => playSound('click')}
                />
              </div>

              {session.role === 'host' && (
                <PairingInspector
                  lanUrl={session.lanUrl ?? ''}
                  displayUrl={session.displayUrl ?? window.location.origin}
                  interfaces={session.interfaces ?? []}
                  pinEnabled={session.pinRequired}
                  pinCode={session.pin ?? ''}
                  ephemeral={session.ephemeral}
                  busyControl={busyControl}
                  onSelectInterface={handleSelectInterface}
                  onTogglePIN={handleTogglePIN}
                  onRegeneratePIN={handleRegeneratePIN}
                  onToggleEphemeral={handleToggleEphemeral}
                  onCopiedUrl={() => playSound('copy')}
                  onOpenGuide={handleOpenGuide}
                />
              )}
            </div>

            {/* Mobile & Tablet single-handed workspace (< 1024px) */}
            <div className="lg:hidden space-y-4">
              <div className="flex items-center justify-between gap-2 px-0.5 text-[13.5px] text-[var(--text-secondary)]">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  className="inline-flex items-center gap-2 font-medium text-[var(--text-primary)]"
                >
                  <span
                    className="h-[8px] w-[8px] rounded-full"
                    style={{
                      backgroundColor:
                        socket.connectionState === 'connected'
                          ? 'var(--status-success)'
                          : 'var(--accent-signal)',
                    }}
                    aria-hidden="true"
                  />
                  <span className="tabular-nums">
                    {dict.devices.devicesConnected(socket.peers.length)}
                  </span>
                </button>
                <span>{session.ephemeral ? dict.common.ephemeralMode : dict.header.localLan}</span>
              </div>

              <div
                role="tablist"
                aria-label={dict.mobileTabs.tablistAriaLabel}
                className="grid grid-cols-2 gap-1.5 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mobileTab === 0}
                  onClick={() => setMobileTab(0)}
                  className={cn(
                    'flex h-[46px] items-center justify-center gap-2 rounded-[10px] text-[14.5px] font-semibold transition-colors',
                    mobileTab === 0
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-control)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                  )}
                >
                  <FolderOpen
                    size={18}
                    weight={mobileTab === 0 ? 'fill' : 'regular'}
                    className={mobileTab === 0 ? 'text-[var(--accent-signal)]' : undefined}
                    aria-hidden="true"
                  />
                  <span>{dict.mobileTabs.files}</span>
                  <span className="rounded-md bg-[var(--bg-inset)] px-1.5 py-0.5 text-[12px] font-semibold tabular-nums text-[var(--text-secondary)]">
                    {socket.files.length + mergedTransfers.length}
                  </span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={mobileTab === 1}
                  onClick={() => setMobileTab(1)}
                  className={cn(
                    'flex h-[46px] items-center justify-center gap-2 rounded-[10px] text-[14.5px] font-semibold transition-colors',
                    mobileTab === 1
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-control)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                  )}
                >
                  <ClipboardText
                    size={18}
                    weight={mobileTab === 1 ? 'fill' : 'regular'}
                    className={mobileTab === 1 ? 'text-[var(--accent-signal)]' : undefined}
                    aria-hidden="true"
                  />
                  <span>{dict.mobileTabs.clipboard}</span>
                  <span className="rounded-md bg-[var(--bg-inset)] px-1.5 py-0.5 text-[12px] font-semibold tabular-nums text-[var(--text-secondary)]">
                    {socket.clipboard.length}
                  </span>
                </button>
              </div>

              <TransitionPanel activeIndex={mobileTab}>
                <div className="space-y-4">
                  <DropzoneCard
                    compact
                    onFilesSelected={handleUploadFiles}
                    disabled={socket.connectionState === 'closed'}
                  />
                  {primaryTransfer && (
                    <ActiveTransferCard
                      transfer={primaryTransfer}
                      saveDir={session.saveDir}
                      ephemeral={session.ephemeral}
                    />
                  )}
                  <TransferQueueCard
                    activeTransfers={mergedTransfers}
                    files={socket.files}
                    removedFiles={socket.removedFiles}
                    onCancelTransfer={handleCancelTransfer}
                    onRemoveFile={handleRemoveFile}
                    onPreviewFile={setPreviewFile}
                    onRestoreFile={handleRestoreFile}
                    removingId={removingId}
                    restoringId={restoringId}
                  />
                </div>

                <div>
                  <SharedClipboardCard
                    items={socket.clipboard}
                    connectionState={socket.connectionState}
                    onSend={socket.pushClipboard}
                    onClear={handleClearClipboard}
                    onDeleteItem={handleDeleteClipboardItem}
                    canUndo={socket.canUndoClipboard}
                    undoLabel={clipboardUndoLabel}
                    onUndo={handleUndoClipboard}
                    onCopied={() => playSound('copy')}
                    onSent={() => playSound('click')}
                  />
                </div>
              </TransitionPanel>
            </div>
          </main>

          <FooterCredit />

          <MobilePairingDrawer
            open={drawerOpen}
            onOpenChange={setDrawerOpen}
            isHost={session.role === 'host'}
            lanUrl={session.lanUrl ?? ''}
            displayUrl={session.displayUrl ?? window.location.origin}
            interfaces={session.interfaces ?? []}
            pinEnabled={session.pinRequired}
            pinCode={session.pin ?? ''}
            ephemeral={session.ephemeral}
            saveDir={session.saveDir}
            peers={socket.peers}
            busyControl={busyControl}
            onSelectInterface={handleSelectInterface}
            onTogglePIN={handleTogglePIN}
            onRegeneratePIN={handleRegeneratePIN}
            onToggleEphemeral={handleToggleEphemeral}
            onCopiedUrl={() => playSound('copy')}
            onOpenGuide={handleOpenGuide}
          />

          <DeviceGuideDialog open={guideOpen} onOpenChange={setGuideOpen} />

          <EndSessionDialog
            open={endDialogOpen}
            onOpenChange={setEndDialogOpen}
            ephemeral={session.ephemeral}
            loading={endingSession}
            onConfirm={handleConfirmEndSession}
          />

          <FilePreviewDialog
            file={previewFile}
            onClose={() => setPreviewFile(null)}
            onCopied={() => playSound('copy')}
          />
        </div>
      )}
    </MotionConfig>
  );
}

export default App;
