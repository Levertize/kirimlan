import * as React from 'react';
import { CaretDown, Devices, Laptop, LockSimple, WarningCircle, WifiSlash } from '@phosphor-icons/react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Button } from '@/components/ui/Button';
import { FooterCredit } from '@/components/ui/FooterCredit';
import { LogoMark } from '@/components/ui/Logo';
import { ThemeToggle, type ThemeMode } from '@/components/ui/ThemeToggle';
import { LangToggle, useI18n } from '@/lib/i18n';
import { playSound } from '@/lib/sound';
import { cn } from '@/lib/utils';
import { DeviceGuide } from './DeviceGuide';

interface PinGateProps {
  mode: 'pin' | 'missing-token' | 'session-closed';
  canClaimHost: boolean;
  claimingHost: boolean;
  errorMessage: string | null;
  retryAfterSeconds: number;
  submitting: boolean;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onSubmitPIN: (pin: string) => void;
  onClaimHost: () => void;
  onRetrySession: () => void;
}

export function PinGate({
  mode,
  canClaimHost,
  claimingHost,
  errorMessage,
  retryAfterSeconds,
  submitting,
  theme,
  onToggleTheme,
  onSubmitPIN,
  onClaimHost,
  onRetrySession,
}: PinGateProps) {
  const { dict } = useI18n();
  const [digits, setDigits] = React.useState<string[]>(['', '', '', '']);
  const [countdown, setCountdown] = React.useState(retryAfterSeconds);
  const [helpOpen, setHelpOpen] = React.useState(false);
  const inputRefs = React.useRef<Array<HTMLInputElement | null>>([]);
  const prefersReducedMotion = useReducedMotion();
  const helpSectionId = React.useId();

  React.useEffect(() => {
    setHelpOpen(false);
  }, [mode, canClaimHost]);

  React.useEffect(() => {
    setCountdown(retryAfterSeconds);
  }, [retryAfterSeconds]);

  React.useEffect(() => {
    if (countdown <= 0) return;
    const id = window.setInterval(() => {
      setCountdown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [countdown]);

  React.useEffect(() => {
    if (mode === 'pin') {
      inputRefs.current[0]?.focus();
    }
  }, [mode]);

  const pinString = digits.join('');
  const isLockedOut = countdown > 0;

  const handleChange = (idx: number, raw: string) => {
    const clean = raw.replace(/\D/g, '');
    if (!clean) {
      setDigits((prev) => {
        const next = [...prev];
        next[idx] = '';
        return next;
      });
      return;
    }

    // Handle paste of full 4 digits into any box.
    if (clean.length > 1) {
      const next = ['', '', '', ''];
      for (let i = 0; i < 4 && i < clean.length; i++) {
        next[i] = clean[i];
      }
      setDigits(next);
      const focusIdx = Math.min(3, clean.length);
      inputRefs.current[focusIdx]?.focus();
      if (clean.length >= 4 && !isLockedOut) {
        onSubmitPIN(next.join(''));
      }
      return;
    }

    setDigits((prev) => {
      const next = [...prev];
      next[idx] = clean[0];
      return next;
    });
    if (idx < 3) {
      inputRefs.current[idx + 1]?.focus();
    }
  };

  const handleKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[idx] && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    } else if (e.key === 'ArrowRight' && idx < 3) {
      inputRefs.current[idx + 1]?.focus();
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinString.length !== 4 || isLockedOut) return;
    onSubmitPIN(pinString);
  };

  const expandableDeviceHelp = (
    <div className="mt-5 border-t border-[var(--border-subtle)] pt-4">
      <button
        type="button"
        aria-expanded={helpOpen}
        aria-controls={helpSectionId}
        onClick={() => setHelpOpen((prev) => !prev)}
        className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-[11px] border border-[var(--border-control)] bg-[var(--bg-inset)] px-3.5 py-2 text-left text-[13px] font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-dashed)] hover:bg-[var(--bg-surface)] active:scale-[0.99]"
      >
        <span className="flex items-center gap-2">
          <Devices size={17} weight="bold" aria-hidden="true" className="shrink-0 text-[var(--accent-signal)]" />
          <span>{dict.pinGate.helpButton}</span>
        </span>
        <CaretDown
          size={15}
          weight="bold"
          aria-hidden="true"
          className={cn(
            'shrink-0 text-[var(--text-muted)] transition-transform duration-150',
            helpOpen && 'rotate-180 text-[var(--text-primary)]',
          )}
        />
      </button>

      <AnimatePresence initial={false}>
        {helpOpen && (
          <motion.div
            id={helpSectionId}
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
            transition={prefersReducedMotion ? { duration: 0.01 } : { duration: 0.18, ease: [0.2, 0, 0, 1] }}
            className="overflow-hidden"
          >
            <div className="pt-3.5">
              <DeviceGuide compact />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--bg-canvas)] px-4 py-6">
      <div className="mx-auto flex w-full max-w-[440px] items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <LogoMark size={24} />
          <span className="text-[17px] font-bold tracking-[-0.02em] text-[var(--text-primary)]">
            {dict.common.appName}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <LangToggle onToggleSound={() => playSound('click')} />
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
        </div>
      </div>

      <main className="mx-auto flex flex-1 w-full max-w-[440px] items-center justify-center py-8">
        <div className="card-panel w-full p-5 sm:p-6">
          {mode === 'pin' && (
            <>
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--accent-signal-soft)] text-[var(--accent-signal)]">
                <LockSimple size={22} weight="bold" aria-hidden="true" />
              </div>
              <h1 className="mt-4 text-[20px] font-bold tracking-[-0.015em] text-[var(--text-primary)]">
                {dict.pinGate.enterPinTitle}
              </h1>
              <p className="mt-1 text-[13.5px] text-[var(--text-secondary)]">
                {dict.pinGate.enterPinBody}
              </p>

              <form onSubmit={handleSubmit} className="mt-5">
                <div className="grid grid-cols-4 gap-2.5">
                  {digits.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={(el) => {
                        inputRefs.current[idx] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                      maxLength={4}
                      value={digit}
                      disabled={submitting || isLockedOut}
                      onChange={(e) => handleChange(idx, e.target.value)}
                      onKeyDown={(e) => handleKeyDown(idx, e)}
                      aria-label={dict.pinGate.pinDigitAriaLabel(idx + 1)}
                      className="h-[58px] w-full rounded-[12px] border border-[var(--border-control)] bg-[var(--bg-inset)] text-center text-[24px] font-bold text-[var(--text-primary)] tabular-nums transition-colors focus:border-[var(--accent-signal)] focus:bg-[var(--bg-surface)] focus:outline-none disabled:opacity-50"
                    />
                  ))}
                </div>

                {(errorMessage || isLockedOut) && (
                  <div
                    role="alert"
                    className="mt-4 flex items-start gap-2 rounded-[10px] border border-[var(--status-danger)]/30 bg-[var(--status-danger-soft)] px-3 py-2.5 text-[13px] text-[var(--status-danger)]"
                  >
                    <WarningCircle size={17} weight="fill" className="mt-0.5 shrink-0" aria-hidden="true" />
                    <span className="tabular-nums">
                      {isLockedOut
                        ? dict.pinGate.retryIn(countdown)
                        : errorMessage}
                    </span>
                  </div>
                )}

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  loading={submitting}
                  disabled={pinString.length !== 4 || isLockedOut}
                  className="mt-5 w-full h-[44px]"
                >
                  {dict.pinGate.joinSession}
                </Button>
              </form>

              {expandableDeviceHelp}
            </>
          )}

          {mode === 'missing-token' && (
            <>
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--accent-signal-soft)] text-[var(--accent-signal)]">
                {canClaimHost ? (
                  <Laptop size={22} weight="bold" aria-hidden="true" />
                ) : (
                  <LockSimple size={22} weight="bold" aria-hidden="true" />
                )}
              </div>
              <h1 className="mt-4 text-[20px] font-bold tracking-[-0.015em] text-[var(--text-primary)]">
                {canClaimHost ? dict.pinGate.openLocalHostTitle : dict.pinGate.scanQrTitle}
              </h1>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
                {canClaimHost
                  ? dict.pinGate.openLocalHostBody
                  : errorMessage || dict.pinGate.missingTokenFallback}
              </p>

              {canClaimHost ? (
                <>
                  <div className="mt-5 space-y-2.5">
                    <Button
                      variant="primary"
                      size="lg"
                      loading={claimingHost}
                      onClick={onClaimHost}
                      className="w-full h-[46px]"
                    >
                      <Laptop size={18} weight="bold" aria-hidden="true" />
                      {dict.pinGate.openHostRoom}
                    </Button>
                    <p className="text-center text-[12px] text-[var(--text-secondary)]">
                      {dict.pinGate.loopbackHint(errorMessage)}
                    </p>
                  </div>
                  {expandableDeviceHelp}
                </>
              ) : (
                <>
                  <DeviceGuide compact className="mt-5" />
                  <Button variant="secondary" size="lg" className="mt-4 w-full" onClick={onRetrySession}>
                    {dict.pinGate.retryConnection}
                  </Button>
                </>
              )}
            </>
          )}

          {mode === 'session-closed' && (
            <>
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--status-danger-soft)] text-[var(--status-danger)]">
                <WifiSlash size={22} weight="bold" aria-hidden="true" />
              </div>
              <h1 className="mt-4 text-[20px] font-bold tracking-[-0.015em] text-[var(--text-primary)]">
                {dict.pinGate.sessionEndedTitle}
              </h1>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
                {errorMessage || dict.pinGate.sessionEndedFallback}
              </p>
              <Button variant="secondary" size="lg" className="mt-5 w-full" onClick={onRetrySession}>
                {dict.pinGate.checkAgain}
              </Button>
            </>
          )}
        </div>
      </main>
      <FooterCredit className="pb-2 pt-0" />
    </div>
  );
}
