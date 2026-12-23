'use client';

import { Minus, Plus } from 'lucide-react';
import type { Control, FieldPath, FieldValues } from 'react-hook-form';
import { Button } from '@/app/_components/ui/button';
import {
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/app/_components/ui/form';

interface CounterFieldProps<T extends FieldValues> {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
  min: number;
  max: number;
}

/** A whole number changed with − and + buttons (number of dependants). */
export function CounterField<T extends FieldValues>({
  control,
  name,
  label,
  min,
  max,
}: CounterFieldProps<T>) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => {
        const value: number = field.value ?? min;
        return (
          <FormItem>
            <FormLabel>{label}</FormLabel>
            <div className="flex items-center gap-4">
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label={`Fewer: ${label}`}
                disabled={value <= min}
                onClick={() => field.onChange(value - 1)}
              >
                <Minus />
              </Button>
              {/* aria-live: screen readers announce the new number. */}
              <span
                className="w-10 text-center font-semibold text-2xl tabular-nums"
                aria-live="polite"
              >
                {value}
              </span>
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label={`More: ${label}`}
                disabled={value >= max}
                onClick={() => field.onChange(value + 1)}
              >
                <Plus />
              </Button>
            </div>
            <FormMessage />
          </FormItem>
        );
      }}
    />
  );
}
