import { MoonStars, Sun } from '@phosphor-icons/react';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';

export type ThemeMode = 'light' | 'dark';

interface ThemeToggleProps {
  theme: ThemeMode;
  onToggle: () => void;
  className?: string;
}

/**
 * Tactile pill theme toggle matching reference-ui.jpg header right control.
 */
export function ThemeToggle({ theme, onToggle, className }: ThemeToggleProps) {
  const { dict } = useI18n();
  const isDark = theme === 'dark';
  const label = isDark ? dict.themeToggle.switchToLight : dict.themeToggle.switchToDark;

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label={label}
      title={label}
      onClick={onToggle}
      className={cn(
        'relative inline-flex h-[36px] w-[72px] shrink-0 items-center rounded-full border border-[var(--border-control)] bg-[var(--bg-surface)] p-[3px] shadow-[var(--shadow-control)] transition-colors duration-150 hover:border-[var(--border-dashed)]',
        className,
      )}
    >
      {/* Left icon slot: Moon (dark indicator) */}
      <span
        className={cn(
          'relative z-10 flex h-[28px] w-[30px] items-center justify-center transition-colors duration-150',
          isDark ? 'text-white' : 'text-[var(--text-primary)]',
        )}
        aria-hidden="true"
      >
        <MoonStars size={16} weight="fill" />
      </span>

      {/* Right slot: Signal Orange pill track + crisp white circular thumb matching reference */}
      <span
        className={cn(
          'relative z-10 flex h-[28px] w-[34px] items-center justify-center transition-colors duration-150',
          isDark ? 'text-[var(--text-secondary)]' : 'text-white',
        )}
        aria-hidden="true"
      >
        {isDark ? (
          <Sun size={16} weight="bold" />
        ) : (
          <span className="h-[22px] w-[22px] rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,0.16)] translate-x-[3px]" />
        )}
      </span>

      {/* Sliding Signal Orange active capsule */}
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute top-[3px] bottom-[3px] w-[36px] rounded-full bg-[var(--accent-signal)] transition-transform duration-150',
          isDark ? 'left-[3px] translate-x-0' : 'left-[3px] translate-x-[28px]',
        )}
      />
    </button>
  );
}
