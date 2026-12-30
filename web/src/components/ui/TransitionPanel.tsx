import * as React from 'react';
import { AnimatePresence, motion, type Transition, type Variant } from 'motion/react';
import { cn } from '@/lib/utils';

export interface TransitionPanelProps {
  children: React.ReactNode[];
  activeIndex: number;
  className?: string;
  transition?: Transition;
  variants?: { enter: Variant; center: Variant; exit: Variant };
}

const defaultVariants = {
  enter: { opacity: 0, y: 6 },
  center: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -4 },
};

const defaultTransition: Transition = {
  duration: 0.16,
  ease: [0.2, 0, 0, 1],
};

/**
 * Motion Primitives TransitionPanel adapted for reduced-motion-safe mobile view switching.
 */
export function TransitionPanel({
  children,
  activeIndex,
  className,
  transition = defaultTransition,
  variants = defaultVariants,
}: TransitionPanelProps) {
  return (
    <div className={cn('relative', className)}>
      <AnimatePresence initial={false} mode="wait">
        <motion.div
          key={activeIndex}
          variants={variants}
          transition={transition}
          initial="enter"
          animate="center"
          exit="exit"
        >
          {children[activeIndex]}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
