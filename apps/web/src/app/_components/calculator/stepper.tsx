'use client';

import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { STEPS } from './steps';

interface StepperProps {
  /** The step being shown (0-based). */
  current: number;
  /** Steps up to this one can be jumped to. */
  furthest: number;
  /** Steps that have a field with an error. */
  stepsWithErrors: number[];
  onSelect: (step: number) => void;
}

export function Stepper({
  current,
  furthest,
  stepsWithErrors,
  onSelect,
}: StepperProps) {
  return (
    <nav aria-label="Form steps">
      <ol className="flex items-center gap-2">
        {STEPS.map((step, index) => {
          const done = index < current;
          const hasError = stepsWithErrors.includes(index);
          return (
            <li
              key={step.title}
              // Every step but the last grows, to make room for its line.
              className={cn(
                'flex items-center gap-2',
                index < STEPS.length - 1 && 'flex-1'
              )}
            >
              <button
                type="button"
                onClick={() => onSelect(index)}
                disabled={index > furthest}
                aria-current={index === current ? 'step' : undefined}
                className="group flex items-center gap-2 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed"
              >
                <span
                  className={cn(
                    'relative flex size-8 shrink-0 items-center justify-center rounded-full border font-medium text-sm transition-colors',
                    index === current &&
                      'border-primary bg-primary text-primary-foreground',
                    done && 'border-primary bg-primary/15 text-primary',
                    index > current && 'text-muted-foreground'
                  )}
                >
                  {done ? <Check className="size-4" /> : index + 1}
                  {hasError && (
                    <span className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-red-500 ring-2 ring-background">
                      <span className="sr-only">Has an error</span>
                    </span>
                  )}
                </span>
                {/* Names are hidden on phones; the heading below has them. */}
                <span
                  className={cn(
                    'hidden text-sm sm:inline',
                    index === current
                      ? 'font-medium'
                      : 'text-muted-foreground group-enabled:group-hover:text-foreground'
                  )}
                >
                  {step.title}
                </span>
              </button>
              {index < STEPS.length - 1 && (
                <span
                  aria-hidden
                  className={cn(
                    'h-px flex-1 transition-colors',
                    done ? 'bg-primary' : 'bg-border'
                  )}
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
