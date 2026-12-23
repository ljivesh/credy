'use client';

import { useState } from 'react';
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
import { formatMoney, formatMoneyText, parseMoney } from '@/lib/money';

interface MoneyInputProps
  extends Omit<React.ComponentProps<typeof Input>, 'value' | 'onChange'> {
  value: number | undefined;
  onChange: (value: number | undefined) => void;
}

/**
 * A text box that shows "12,800" while reporting the number 12800.
 * The text is kept here; the form only ever sees the number.
 */
function MoneyInput({ value, onChange, onBlur, ...props }: MoneyInputProps) {
  const [text, setText] = useState(() => formatMoney(value));

  // The form value changed from outside (Reset, Fill example): show it.
  // Object.is so that NaN (text like "-") counts as equal to NaN.
  if (!Object.is(parseMoney(text), value)) {
    setText(formatMoney(value));
  }

  return (
    <Input
      {...props}
      type="text"
      // Phones show a numeric keypad.
      inputMode="decimal"
      autoComplete="off"
      placeholder="0"
      value={text}
      onChange={(event) => {
        const input = event.target;
        // Add commas only while typing at the end. Reformatting during an
        // edit in the middle would make the cursor jump.
        const typingAtEnd = input.selectionStart === input.value.length;
        const next = typingAtEnd
          ? formatMoneyText(input.value)
          : input.value.replace(/[^\d.,-]/g, '');
        setText(next);
        onChange(parseMoney(next));
      }}
      onBlur={(event) => {
        setText(formatMoneyText(text));
        onBlur?.(event);
      }}
    />
  );
}

interface MoneyFieldProps<T extends FieldValues> {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
  /** Shown inside the input on the right, e.g. "per month". */
  suffix: string;
  description?: string;
}

/** A dollar amount wired to react-hook-form. */
export function MoneyField<T extends FieldValues>({
  control,
  name,
  label,
  suffix,
  description,
}: MoneyFieldProps<T>) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted-foreground">
              $
            </span>
            <FormControl>
              <MoneyInput
                className="h-11 pr-24 pl-7 text-base md:text-base"
                name={field.name}
                ref={field.ref}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
              />
            </FormControl>
            <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-muted-foreground text-sm">
              {suffix}
            </span>
          </div>
          {description && <FormDescription>{description}</FormDescription>}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
