'use client';

import { animate, useReducedMotion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { formatAud } from '@/lib/money';

interface AnimatedMoneyProps {
  value: number;
  /** Count up from this on first show. Without it, the first show is instant. */
  from?: number;
}

/** A dollar amount that counts up or down to its new value. */
export function AnimatedMoney({ value, from }: AnimatedMoneyProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const previous = useRef(from ?? value);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const start = previous.current;
    previous.current = value;
    const element = ref.current;
    if (!element || reducedMotion || start === value) return;

    const controls = animate(start, value, {
      duration: 0.5,
      ease: 'easeOut',
      onUpdate: (latest) => {
        element.textContent = formatAud(Math.round(latest));
      },
      // Finish on the exact value (the steps in between are rounded).
      onComplete: () => {
        element.textContent = formatAud(value);
      },
    });
    return () => controls.stop();
  }, [value, reducedMotion]);

  // The real value is what is rendered, so it is right even with no script
  // and for screen readers; the animation only rewrites the text briefly.
  return <span ref={ref}>{formatAud(value)}</span>;
}
