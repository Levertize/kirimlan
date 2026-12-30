import { cn } from '@/lib/utils';

interface LogoProps {
  className?: string;
  size?: number;
}

/**
 * KirimLAN geometric two-way transfer mark in Signal Orange, matching reference-ui.jpg.
 */
export function LogoMark({ className, size = 24 }: LogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn('shrink-0', className)}
      aria-hidden="true"
    >
      <path
        d="M11.5 6.5L5.5 12.25L11.5 18V14.2H15.2V10.3H11.5V6.5Z"
        fill="var(--accent-signal)"
      />
      <path
        d="M16.5 21.5L22.5 15.75L16.5 10V13.8H12.8V17.7H16.5V21.5Z"
        fill="var(--accent-signal)"
      />
    </svg>
  );
}
