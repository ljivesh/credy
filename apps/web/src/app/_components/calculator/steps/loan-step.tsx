'use client';

import { useFormContext, useWatch } from 'react-hook-form';
import { Button } from '@/app/_components/ui/button';
import {
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/app/_components/ui/form';
import { Slider } from '@/app/_components/ui/slider';
import type { ClientFormValues } from '@/lib/store/scenario-store';
import { FIELD_LABELS, formatFieldValue, STEPS } from '../steps';

const TERM_PRESETS = [20, 25, 30];
const MIN_TERM = 1;
const MAX_TERM = 40;

interface LoanStepProps {
  /** Jump back to a step to change its answers. */
  onEdit: (step: number) => void;
}

export function LoanStep({ onEdit }: LoanStepProps) {
  const { control } = useFormContext<ClientFormValues>();
  // Everything entered so far, for the review list.
  const draft = useWatch({ control });

  return (
    <div className="space-y-8">
      <FormField
        control={control}
        name="loanTermYears"
        render={({ field }) => (
          <FormItem>
            <div className="flex items-baseline justify-between">
              <FormLabel>Loan term</FormLabel>
              <span className="font-semibold text-2xl tabular-nums">
                {field.value}{' '}
                <span className="font-normal text-muted-foreground text-sm">
                  years
                </span>
              </span>
            </div>
            <Slider
              aria-label="Loan term in years"
              min={MIN_TERM}
              max={MAX_TERM}
              step={1}
              value={[field.value ?? MIN_TERM]}
              onValueChange={([years]) => field.onChange(years)}
            />
            <div className="flex gap-2 pt-1">
              {TERM_PRESETS.map((years) => (
                <Button
                  key={years}
                  type="button"
                  size="sm"
                  variant={field.value === years ? 'secondary' : 'outline'}
                  onClick={() => field.onChange(years)}
                >
                  {years} years
                </Button>
              ))}
            </div>
            <FormMessage />
          </FormItem>
        )}
      />

      <div className="space-y-3">
        <p className="font-medium text-sm">Check the details</p>
        {/* The last step is this one, so it is left out of the review. */}
        {STEPS.slice(0, -1).map((step, index) => (
          <div key={step.title} className="rounded-lg border p-3">
            <div className="mb-1 flex items-center justify-between">
              <p className="text-muted-foreground text-xs uppercase tracking-wide">
                {step.title}
              </p>
              <Button
                type="button"
                variant="link"
                size="sm"
                className="h-auto p-0"
                onClick={() => onEdit(index)}
              >
                Edit
              </Button>
            </div>
            <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
              {step.fields.map((name) => {
                const text = formatFieldValue(name, draft);
                return (
                  <div key={name} className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">
                      {FIELD_LABELS[name]}
                    </dt>
                    <dd
                      className={
                        text
                          ? 'font-medium tabular-nums'
                          : 'font-medium text-destructive dark:text-red-400'
                      }
                    >
                      {text || 'Missing'}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </div>
        ))}
      </div>
    </div>
  );
}
