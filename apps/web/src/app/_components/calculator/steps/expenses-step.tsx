'use client';

import { useFormContext } from 'react-hook-form';
import { Button } from '@/app/_components/ui/button';
import type { ClientFormValues } from '@/lib/store/scenario-store';
import { MoneyField } from '../money-field';

const DEBT_FIELDS = [
  'existingMonthlyRepayments',
  'existingLoanBalances',
  'creditCardLimits',
] as const;

export function ExpensesStep() {
  const { control, setValue } = useFormContext<ClientFormValues>();

  function clearDebts() {
    for (const name of DEBT_FIELDS) {
      setValue(name, 0, { shouldValidate: true, shouldDirty: true });
    }
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <MoneyField
          control={control}
          name="declaredMonthlyExpenses"
          label="Living expenses"
          suffix="per month"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-5">
        <p className="font-medium text-sm">Existing debts</p>
        <Button type="button" variant="outline" size="sm" onClick={clearDebts}>
          No existing debts
        </Button>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <MoneyField
          control={control}
          name="existingMonthlyRepayments"
          label="Loan repayments"
          suffix="per month"
          description="Car, personal and other home loans."
        />
        <MoneyField
          control={control}
          name="existingLoanBalances"
          label="Loan balances"
          suffix="total"
          description="What is still owed on those loans."
        />
        <MoneyField
          control={control}
          name="creditCardLimits"
          label="Credit card limits"
          suffix="total"
          description="The limits, not what is owed."
        />
      </div>
    </div>
  );
}
