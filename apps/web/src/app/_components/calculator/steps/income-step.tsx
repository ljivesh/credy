'use client';

import { useFormContext } from 'react-hook-form';
import type { ClientFormValues } from '@/lib/store/scenario-store';
import { MoneyField } from '../money-field';

export function IncomeStep() {
  const { control } = useFormContext<ClientFormValues>();

  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <MoneyField
        control={control}
        name="netMonthlyIncome"
        label="Net income (after tax)"
        suffix="per month"
      />
      <MoneyField
        control={control}
        name="grossAnnualIncome"
        label="Gross income (before tax)"
        suffix="per year"
      />
      <MoneyField
        control={control}
        name="rentalMonthlyIncome"
        label="Rental income"
        suffix="per month"
        description="From investment properties. Leave at 0 if none."
      />
    </div>
  );
}
