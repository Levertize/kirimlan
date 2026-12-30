import { Switch as BaseSwitch } from '@base-ui/react/switch';
import { cn } from '@/lib/utils';

interface TactileSwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  ariaLabel: string;
  className?: string;
}

export function TactileSwitch({
  checked,
  onCheckedChange,
  disabled,
  ariaLabel,
  className,
}: TactileSwitchProps) {
  return (
    <BaseSwitch.Root
      checked={checked}
      onCheckedChange={onCheckedChange}
      disabled={disabled}
      aria-label={ariaLabel}
      className={cn(
        'relative inline-flex h-[28px] w-[50px] shrink-0 items-center rounded-full p-[2px] transition-colors duration-150',
        checked ? 'bg-[var(--accent-signal)]' : 'bg-[var(--switch-off)]',
        disabled && 'opacity-50',
        className,
      )}
    >
      <BaseSwitch.Thumb
        className={cn(
          'block h-[24px] w-[24px] rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.22)] transition-transform duration-150',
          checked ? 'translate-x-[22px]' : 'translate-x-0',
        )}
      />
    </BaseSwitch.Root>
  );
}
