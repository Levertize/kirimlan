import * as React from 'react';
import { CloudArrowUp, FolderOpen } from '@phosphor-icons/react';
import { motion } from 'motion/react';
import { Button } from '@/components/ui/Button';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/utils';

interface DropzoneCardProps {
  onFilesSelected: (files: File[]) => void;
  disabled?: boolean;
  compact?: boolean;
}

export function DropzoneCard({ onFilesSelected, disabled, compact }: DropzoneCardProps) {
  const { dict } = useI18n();
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = React.useState(false);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (!disabled) setDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (disabled) return;
    const dropped = Array.from(e.dataTransfer.files ?? []);
    if (dropped.length > 0) {
      onFilesSelected(dropped);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []);
    if (selected.length > 0) {
      onFilesSelected(selected);
    }
    e.target.value = '';
  };

  return (
    <motion.section
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      whileTap={disabled ? undefined : { scale: 0.99 }}
      transition={{ type: 'spring', stiffness: 460, damping: 30 }}
      aria-label={dict.dropzone.sectionAriaLabel}
      className={cn(
        'flex flex-col items-center justify-center rounded-[16px] border-[1.5px] border-dashed text-center transition-colors duration-150',
        dragging
          ? 'border-[var(--accent-signal)] bg-[var(--accent-signal-soft)]'
          : 'border-[var(--border-dashed)] bg-[var(--bg-surface)]',
        compact ? 'px-5 py-6' : 'px-6 py-5 min-h-[178px]',
      )}
    >
      <input
        ref={inputRef}
        type="file"
        multiple
        onChange={handleInputChange}
        className="sr-only"
        aria-label={dict.dropzone.inputAriaLabel}
        disabled={disabled}
      />

      <motion.div
        animate={{ y: dragging ? -4 : 0, scale: dragging ? 1.08 : 1 }}
        transition={{ type: 'spring', stiffness: 420, damping: 24 }}
        className="mb-2"
      >
        <CloudArrowUp
          size={compact ? 38 : 42}
          weight="regular"
          className={cn(
            'transition-colors',
            dragging ? 'text-[var(--accent-signal)]' : 'text-[var(--text-primary)]',
          )}
          aria-hidden="true"
        />
      </motion.div>

      <p className="text-[16.5px] font-bold tracking-[-0.01em] text-[var(--text-primary)]">
        {dragging ? dict.dropzone.titleDragging : dict.dropzone.title}
      </p>
      <p className="mt-1 text-[14px] text-[var(--text-secondary)]">
        {dict.dropzone.subtitle}
      </p>

      <Button
        variant="primary"
        size="lg"
        className={cn('mt-4', compact && 'w-full')}
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
      >
        <FolderOpen size={19} weight="bold" aria-hidden="true" />
        {dict.dropzone.browseButton}
      </Button>
    </motion.section>
  );
}
