'use client';

import type { Control, FieldPath, FieldValues } from 'react-hook-form';
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/app/_components/ui/form';
import { Input } from '@/app/_components/ui/input';
import { cn } from '@/lib/utils';

interface NumberFieldProps<T extends FieldValues> {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
  /** Shown inside the input on the left, e.g. "$". */
  prefix?: string;
  /** Shown inside the input on the right, e.g. "per month". */
  suffix?: string;
  description?: string;
  /** Whole numbers only (dependants, loan term). */
  integer?: boolean;
}

/**
 * A number input wired to react-hook-form. The form value is a number, or
 * undefined while the box is empty, so the zod schema sees real numbers.
 */
export function NumberField<T extends FieldValues>({
  control,
  name,
  label,
  prefix,
  suffix,
  description,
  integer = false,
}: NumberFieldProps<T>) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <div className="relative">
            {prefix && (
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted-foreground text-sm">
                {prefix}
              </span>
            )}
            <FormControl>
              <Input
                type="number"
                // Phones show a numeric keypad.
                inputMode={integer ? 'numeric' : 'decimal'}
                min={0}
                step={integer ? 1 : 'any'}
                placeholder="0"
                className={cn(
                  // Hide the browser's up/down arrows.
                  '[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none',
                  prefix && 'pl-7',
                  suffix && 'pr-24'
                )}
                name={field.name}
                ref={field.ref}
                onBlur={field.onBlur}
                value={field.value ?? ''}
                onChange={(event) => {
                  const value = event.target.valueAsNumber;
                  // An empty box gives NaN; store undefined instead.
                  field.onChange(Number.isNaN(value) ? undefined : value);
                }}
                // Scrolling the page must not change a focused number.
                onWheel={(event) => event.currentTarget.blur()}
              />
            </FormControl>
            {suffix && (
              <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-muted-foreground text-sm">
                {suffix}
              </span>
            )}
          </div>
          {description && <FormDescription>{description}</FormDescription>}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
