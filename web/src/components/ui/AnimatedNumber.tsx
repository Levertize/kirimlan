import * as React from 'react';
import { motion, useReducedMotion, useSpring, useTransform, type SpringOptions } from 'motion/react';
import { cn } from '@/lib/utils';

export interface AnimatedNumberProps {
  value: number;
  decimals?: number;
  className?: string;
  springOptions?: SpringOptions;
}

const DEFAULT_SPRING: SpringOptions = {
  stiffness: 220,
  damping: 28,
  mass: 0.6,
};

export function AnimatedNumber({
  value,
  decimals = 0,
  className,
  springOptions,
}: AnimatedNumberProps) {
  const prefersReducedMotion = useReducedMotion();
  const safeValue = Number.isFinite(value) ? value : 0;

  const spring = useSpring(safeValue, springOptions ?? DEFAULT_SPRING);
  const display = useTransform(spring, (current) => {
    const num = Number.isFinite(current) ? current : 0;
    if (decimals > 0) {
      return num.toFixed(decimals);
    }
    return Math.round(num).toString();
  });

  React.useEffect(() => {
    if (prefersReducedMotion) {
      spring.jump(safeValue);
    } else {
      spring.set(safeValue);
    }
  }, [spring, safeValue, prefersReducedMotion]);

  return (
    <motion.span className={cn('tabular-nums', className)}>
      {display}
    </motion.span>
  );
}
