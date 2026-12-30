import * as React from 'react';
import { CircleNotch } from '@phosphor-icons/react';
import { cn } from '@/lib/utils';

export type ButtonVariant = 'primary' | 'secondary' | 'destructive' | 'end-session' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--accent-signal)] text-white font-semibold border border-transparent shadow-[0_1px_2px_rgba(240,82,11,0.28)] hover:bg-[var(--accent-signal-hover)] active:bg-[var(--accent-signal-active)] active:scale-[0.99] disabled:bg-[var(--disabled-bg)] disabled:text-[var(--disabled-text)] disabled:border-[var(--border-subtle)] disabled:shadow-none',
  secondary:
    'bg-[var(--bg-surface)] text-[var(--text-primary)] font-medium border border-[var(--border-control)] shadow-[var(--shadow-control)] hover:bg-[var(--bg-inset)] hover:border-[var(--border-dashed)] active:bg-[var(--border-subtle)] active:scale-[0.99] disabled:opacity-55',
  destructive:
    'bg-[var(--bg-surface)] text-[var(--text-primary)] font-medium border border-[var(--border-control)] shadow-[var(--shadow-control)] hover:bg-[var(--status-danger-soft)] hover:border-[var(--status-danger)]/45 hover:text-[var(--status-danger)] active:scale-[0.99] disabled:opacity-55',
  'end-session':
    'bg-[var(--accent-signal-soft)] text-[var(--status-danger-text)] font-semibold border border-[var(--accent-signal-border)] hover:bg-[var(--status-danger-soft)] hover:border-[var(--status-danger)]/45 hover:text-[var(--status-danger)] active:scale-[0.99] disabled:opacity-55',
  ghost:
    'bg-transparent text-[var(--text-secondary)] font-medium border border-transparent hover:bg-[var(--bg-inset)] hover:text-[var(--text-primary)] active:scale-[0.99] disabled:opacity-50',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-[38px] px-3.5 text-[14px] rounded-[11px] gap-2',
  md: 'h-[42px] px-4.5 text-[14.5px] rounded-[11px] gap-2',
  lg: 'h-[46px] px-6 text-[15px] rounded-[12px] gap-2.5',
  icon: 'h-[40px] w-[40px] p-0 rounded-[11px]',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'secondary', size = 'md', loading = false, disabled, children, type = 'button', ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        className={cn(
          'inline-flex items-center justify-center whitespace-nowrap select-none transition-[background-color,border-color,color,transform,box-shadow] duration-150 disabled:pointer-events-none',
          variantClasses[variant],
          sizeClasses[size],
          className,
        )}
        {...props}
      >
        {loading && <CircleNotch size={16} weight="bold" className="animate-spin shrink-0" aria-hidden="true" />}
        {children}
      </button>
    );
  },
);

Button.displayName = 'Button';
