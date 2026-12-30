import * as React from 'react';
import { Bell, BellRinging, BellSlash, SpeakerHigh, SpeakerSlash } from '@phosphor-icons/react';
import { toast } from 'sonner';
import { useI18n } from '@/lib/i18n';
import {
  getNotificationPermission,
  isNotificationsSupported,
  requestNotificationPermission,
  setNotificationsEnabled,
} from '@/lib/notifications';
import { playSound, setSoundEnabled } from '@/lib/sound';
import { cn } from '@/lib/utils';

export interface SoundNotifyControlsProps {
  soundEnabled: boolean;
  onToggleSound: () => void;
  notifyEnabled: boolean;
  onToggleNotify: () => void;
  className?: string;
}

const tactileButtonClass =
  'inline-flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-[11px] border border-[var(--border-control)] bg-[var(--bg-surface)] shadow-[var(--shadow-control)] select-none transition-[background-color,border-color,color,transform,box-shadow] duration-150 hover:bg-[var(--bg-inset)] hover:border-[var(--border-dashed)] active:bg-[var(--border-subtle)] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-[var(--accent-signal)] focus-visible:outline-offset-2 disabled:opacity-55 disabled:pointer-events-none';

export function SoundNotifyControls({
  soundEnabled,
  onToggleSound,
  notifyEnabled,
  onToggleNotify,
  className,
}: SoundNotifyControlsProps) {
  const { dict } = useI18n();
  const [requestingNotify, setRequestingNotify] = React.useState(false);

  const permission = getNotificationPermission();
  const notifyUnavailable = permission === 'unsupported' || permission === 'denied';

  const handleSoundClick = () => {
    const turningOn = !soundEnabled;
    onToggleSound();
    if (turningOn) {
      setSoundEnabled(true);
      playSound('click');
    }
  };

  const handleNotifyClick = async () => {
    if (requestingNotify) return;

    if (notifyEnabled) {
      onToggleNotify();
      setNotificationsEnabled(false);
      toast.info(dict.soundNotify.toastMuted);
      return;
    }

    if (!isNotificationsSupported()) {
      const isInsecureOrigin =
        typeof window !== 'undefined' && window.isSecureContext === false;
      toast.info(
        isInsecureOrigin
          ? dict.soundNotify.toastRequiresHttps
          : dict.soundNotify.toastUnsupported,
      );
      return;
    }

    setRequestingNotify(true);
    try {
      const result = await requestNotificationPermission();
      if (result === 'granted') {
        onToggleNotify();
        setNotificationsEnabled(true);
        toast.success(dict.soundNotify.toastEnabled);
      } else if (result === 'denied') {
        toast.error(dict.soundNotify.toastDenied);
      } else if (result === 'unsupported') {
        toast.info(dict.soundNotify.toastRequiresHttps);
      } else {
        toast.info(dict.soundNotify.toastDismissed);
      }
    } finally {
      setRequestingNotify(false);
    }
  };

  const soundLabel = soundEnabled ? dict.soundNotify.muteSound : dict.soundNotify.enableSound;
  const notifyLabel = notifyEnabled
    ? dict.soundNotify.disableNotify
    : permission === 'denied'
      ? dict.soundNotify.notifyBlockedLabel
      : permission === 'unsupported'
        ? dict.soundNotify.notifyHttpLabel
        : dict.soundNotify.enableNotify;

  return (
    <div
      className={cn('inline-flex items-center gap-1.5 shrink-0', className)}
      role="group"
      aria-label={dict.soundNotify.groupAriaLabel}
    >
      <button
        type="button"
        aria-pressed={soundEnabled}
        aria-label={soundLabel}
        title={soundLabel}
        onClick={handleSoundClick}
        className={cn(
          tactileButtonClass,
          soundEnabled ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]',
        )}
      >
        {soundEnabled ? (
          <SpeakerHigh size={18} aria-hidden="true" />
        ) : (
          <SpeakerSlash size={18} aria-hidden="true" />
        )}
      </button>

      <button
        type="button"
        aria-pressed={notifyEnabled}
        aria-label={notifyLabel}
        aria-busy={requestingNotify || undefined}
        title={notifyLabel}
        disabled={requestingNotify}
        onClick={() => void handleNotifyClick()}
        className={cn(
          tactileButtonClass,
          notifyEnabled
            ? 'text-[var(--accent-signal)]'
            : notifyUnavailable
              ? 'text-[var(--text-muted)]'
              : 'text-[var(--text-secondary)]',
        )}
      >
        {notifyEnabled ? (
          <BellRinging size={18} aria-hidden="true" />
        ) : notifyUnavailable ? (
          <BellSlash size={18} aria-hidden="true" />
        ) : (
          <Bell size={18} aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
