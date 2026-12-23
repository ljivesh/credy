'use client';

import { animate, useReducedMotion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { formatAud } from '@/lib/money';
import type { ClientDraft, ClientFormValues } from '@/lib/store/scenario-store';
import { cn } from '@/lib/utils';
import {
  FIELD_LABELS,
  FIELD_UNITS,
  type FieldName,
  formatFieldValue,
  isAnswered,
  STEPS,
} from './steps';

const ALL_FIELDS = STEPS.flatMap((step) => step.fields);
const TEXT_FIELDS: FieldName[] = [
  'applicantType',
  'dependants',
  'loanTermYears',
];

/** A dollar amount that counts up or down to its new value. */
function AnimatedMoney({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const previous = useRef(value);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const from = previous.current;
    previous.current = value;
    const element = ref.current;
    if (!element || reducedMotion || from === value) return;

    const controls = animate(from, value, {
      duration: 0.4,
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

  return <span ref={ref}>{formatAud(value)}</span>;
}

function SnapshotRows({ draft }: { draft: ClientDraft }) {
  return (
    <div className="space-y-4">
      {STEPS.map((step) => (
        <div key={step.title}>
          <p className="mb-1 text-muted-foreground text-xs uppercase tracking-wide">
            {step.title}
          </p>
          <dl className="space-y-1 text-sm">
            {step.fields.map((name) => {
              const value = draft[name];
              const answered = isAnswered(value);
              return (
                <div key={name} className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">
                    {FIELD_LABELS[name]}
                  </dt>
                  <dd
                    className={cn(
                      'text-right tabular-nums',
                      answered ? 'font-medium' : 'text-muted-foreground/50'
                    )}
                  >
                    {!answered && '—'}
                    {answered &&
                      TEXT_FIELDS.includes(name) &&
                      formatFieldValue(name, draft)}
                    {answered && !TEXT_FIELDS.includes(name) && (
                      <>
                        <AnimatedMoney value={value as number} />
                        {FIELD_UNITS[name] && ` ${FIELD_UNITS[name]}`}
                      </>
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>
        </div>
      ))}
    </div>
  );
}

/**
 * The answers so far, updating as the broker types. A sticky card beside the
 * form on wide screens; a collapsed bar under it on phones.
 */
export function SnapshotPanel() {
  const { control } = useFormContext<ClientFormValues>();
  const draft = useWatch({ control });

  const answered = ALL_FIELDS.filter((name) => isAnswered(draft[name])).length;
  const progress = `${answered} of ${ALL_FIELDS.length} answered`;

  return (
    <>
      <aside className="sticky top-4 hidden self-start rounded-xl border bg-card p-5 lg:block">
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="font-semibold">Client snapshot</h2>
          <span className="text-muted-foreground text-xs">{progress}</span>
        </div>
        <SnapshotRows draft={draft} />
      </aside>

      <details className="rounded-xl border bg-card p-4 lg:hidden">
        <summary className="flex cursor-pointer items-baseline justify-between font-semibold">
          Client snapshot
          <span className="font-normal text-muted-foreground text-xs">
            {progress}
          </span>
        </summary>
        <div className="pt-4">
          <SnapshotRows draft={draft} />
        </div>
      </details>
    </>
  );
}
