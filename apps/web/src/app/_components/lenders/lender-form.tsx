'use client';

import {
  type AdminLender,
  type SaveLender,
  saveLenderSchema,
} from '@credy/schemas';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { type Control, type FieldPath, useForm } from 'react-hook-form';
import type { z } from 'zod';
import { Button } from '@/app/_components/ui/button';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/app/_components/ui/form';
import { Input } from '@/app/_components/ui/input';
import { Switch } from '@/app/_components/ui/switch';

/** The form's fields, as react-hook-form types them. */
type FormValues = z.input<typeof saveLenderSchema>;
type NumberField = Exclude<FieldPath<SaveLender>, 'name' | 'active'>;

function toText(value: number | undefined): string {
  return value === undefined || Number.isNaN(value) ? '' : String(value);
}

/** "" -> undefined, "6.09" -> 6.09, anything else -> NaN (shown as an error). */
function toNumber(text: string): number | undefined {
  return text.trim() === '' ? undefined : Number(text);
}

interface NumberInputProps
  extends Omit<React.ComponentProps<typeof Input>, 'value' | 'onChange'> {
  value: number | undefined;
  onChange: (value: number | undefined) => void;
}

/**
 * A text box that reports a number. The text is kept here so that a
 * half-typed value such as "6." is not rewritten while typing.
 */
function NumberInput({ value, onChange, ...props }: NumberInputProps) {
  const [text, setText] = useState(() => toText(value));

  // The form value changed from outside (a reset): show it.
  if (!Object.is(toNumber(text), value)) setText(toText(value));

  return (
    <Input
      {...props}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      className="tabular-nums"
      value={text}
      onChange={(event) => {
        setText(event.target.value);
        onChange(toNumber(event.target.value));
      }}
    />
  );
}

interface RuleFieldProps {
  control: Control<FormValues, unknown, SaveLender>;
  name: NumberField;
  label: string;
  /** What the number means, shown under the box. */
  hint?: string;
}

function RuleField({ control, name, label, hint }: RuleFieldProps) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <NumberInput
              name={field.name}
              ref={field.ref}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
            />
          </FormControl>
          {hint && <FormDescription>{hint}</FormDescription>}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

interface LenderFormProps {
  /** The lender being edited, or null when adding one. */
  lender: AdminLender | null;
  saving: boolean;
  onSave: (values: SaveLender) => void;
  onCancel: () => void;
}

/** Every rule of one lender, checked by the same schema the API uses. */
export function LenderForm({
  lender,
  saving,
  onSave,
  onCancel,
}: LenderFormProps) {
  const form = useForm<FormValues, unknown, SaveLender>({
    resolver: zodResolver(saveLenderSchema),
    defaultValues: lender
      ? saveLenderSchema.parse(lender)
      : { name: '', active: true },
    mode: 'onChange',
  });
  const { control } = form;

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSave)} className="space-y-6">
        <FormField
          control={control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Name</FormLabel>
              <FormControl>
                <Input
                  {...field}
                  value={field.value ?? ''}
                  autoComplete="off"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <fieldset className="space-y-3">
          <legend className="font-medium text-sm">Rates</legend>
          <div className="grid grid-cols-2 gap-3">
            <RuleField
              control={control}
              name="interestRatePct"
              label="Interest rate (%)"
            />
            <RuleField
              control={control}
              name="assessmentBufferPct"
              label="Assessment buffer (%)"
            />
          </div>
          <p className="text-muted-foreground text-xs">
            The servicing limit is worked out at the interest rate plus the
            buffer. Repayments are shown at the interest rate.
          </p>
        </fieldset>

        <fieldset className="space-y-3">
          <legend className="font-medium text-sm">
            Income and commitments
          </legend>
          <div className="grid grid-cols-2 gap-3">
            <RuleField
              control={control}
              name="rentalIncomeSharePct"
              label="Rental income counted (%)"
            />
            <RuleField
              control={control}
              name="cardCommitmentPct"
              label="Card commitment (%)"
              hint="Of total card limits, per month."
            />
          </div>
        </fieldset>

        <fieldset className="space-y-3">
          <legend className="font-medium text-sm">
            Minimum living expenses ($ per month)
          </legend>
          <div className="grid grid-cols-3 gap-3">
            <RuleField
              control={control}
              name="minExpensesSingle"
              label="Single"
            />
            <RuleField
              control={control}
              name="minExpensesCouple"
              label="Couple"
            />
            <RuleField
              control={control}
              name="minExpensesPerDependant"
              label="Per dependant"
            />
          </div>
        </fieldset>

        <RuleField
          control={control}
          name="maxDti"
          label="Maximum debt-to-income"
          hint="Total debt as a multiple of gross annual income, e.g. 6."
        />

        <FormField
          control={control}
          name="active"
          render={({ field }) => (
            <FormItem className="flex items-center justify-between gap-4 rounded-lg border p-3">
              <div className="space-y-0.5">
                <FormLabel>Active</FormLabel>
                <FormDescription>
                  An inactive lender is left out of new calculations. Saved
                  results keep it until they are recalculated.
                </FormDescription>
              </div>
              <FormControl>
                <Switch
                  checked={field.value ?? true}
                  onCheckedChange={field.onChange}
                />
              </FormControl>
            </FormItem>
          )}
        />

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving && <Loader2 className="animate-spin" />}
            {lender ? 'Save changes' : 'Add lender'}
          </Button>
        </div>
      </form>
    </Form>
  );
}
