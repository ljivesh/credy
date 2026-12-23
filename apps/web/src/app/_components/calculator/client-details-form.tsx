'use client';

import {
  type ClientInputs,
  clientInputsSchema,
  DEFAULT_LOAN_TERM_YEARS,
} from '@credy/schemas';
import { zodResolver } from '@hookform/resolvers/zod';
import { type DefaultValues, useForm } from 'react-hook-form';
import type { z } from 'zod';
import { Button } from '@/app/_components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/app/_components/ui/card';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/app/_components/ui/form';
import { RadioGroup, RadioGroupItem } from '@/app/_components/ui/radio-group';
import { useScenarioStore } from '@/lib/store/scenario-store';
import { NumberField } from './number-field';

/** What the form holds while it is being filled in (fields may be empty). */
type FormValues = z.input<typeof clientInputsSchema>;

// Income and expenses start empty so the broker has to enter them. The rest
// start at the values most clients have.
const EMPTY_FORM: DefaultValues<FormValues> = {
  applicantType: 'single',
  dependants: 0,
  rentalMonthlyIncome: 0,
  existingMonthlyRepayments: 0,
  existingLoanBalances: 0,
  creditCardLimits: 0,
  loanTermYears: DEFAULT_LOAN_TERM_YEARS,
};

// Case 2 from the brief: a quick way to see the form filled in.
const EXAMPLE_CLIENT: ClientInputs = {
  applicantType: 'couple',
  dependants: 2,
  netMonthlyIncome: 12800,
  grossAnnualIncome: 160000,
  rentalMonthlyIncome: 2400,
  declaredMonthlyExpenses: 4500,
  existingMonthlyRepayments: 650,
  existingLoanBalances: 25000,
  creditCardLimits: 15000,
  loanTermYears: 30,
};

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-2">
        {children}
      </CardContent>
    </Card>
  );
}

export function ClientDetailsForm() {
  const savedInputs = useScenarioStore((state) => state.inputs);
  const setInputs = useScenarioStore((state) => state.setInputs);
  const clearInputs = useScenarioStore((state) => state.clear);

  const form = useForm<FormValues, unknown, ClientInputs>({
    // The same schema the API uses, so both sides agree on what is valid.
    resolver: zodResolver(clientInputsSchema),
    // Coming back to the page shows what was last submitted.
    defaultValues: savedInputs ?? EMPTY_FORM,
    // Check each field as it is typed in. Not on blur: an error appearing
    // when focus leaves a field moves the page, and a click on Calculate
    // made at that moment would miss the button.
    mode: 'onChange',
  });

  function onSubmit(inputs: ClientInputs) {
    setInputs(inputs);
  }

  function onReset() {
    clearInputs();
    form.reset(EMPTY_FORM);
  }

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="space-y-4"
        noValidate
      >
        <Section title="Applicants" description="Who is applying for the loan.">
          <FormField
            control={form.control}
            name="applicantType"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Applicant type</FormLabel>
                <FormControl>
                  <RadioGroup
                    value={field.value}
                    onValueChange={field.onChange}
                    className="flex h-9 items-center gap-6"
                  >
                    <FormItem className="flex items-center gap-2 space-y-0">
                      <FormControl>
                        <RadioGroupItem value="single" />
                      </FormControl>
                      <FormLabel className="font-normal">Single</FormLabel>
                    </FormItem>
                    <FormItem className="flex items-center gap-2 space-y-0">
                      <FormControl>
                        <RadioGroupItem value="couple" />
                      </FormControl>
                      <FormLabel className="font-normal">Couple</FormLabel>
                    </FormItem>
                  </RadioGroup>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <NumberField
            control={form.control}
            name="dependants"
            label="Number of dependants"
            integer
          />
        </Section>

        <Section
          title="Income"
          description="For all applicants together, in Australian dollars."
        >
          <NumberField
            control={form.control}
            name="netMonthlyIncome"
            label="Net income (after tax)"
            prefix="$"
            suffix="per month"
          />
          <NumberField
            control={form.control}
            name="grossAnnualIncome"
            label="Gross income (before tax)"
            prefix="$"
            suffix="per year"
          />
          <NumberField
            control={form.control}
            name="rentalMonthlyIncome"
            label="Rental income"
            prefix="$"
            suffix="per month"
            description="From investment properties. Leave at 0 if none."
          />
        </Section>

        <Section
          title="Expenses and debts"
          description="What the client spends and already owes."
        >
          <NumberField
            control={form.control}
            name="declaredMonthlyExpenses"
            label="Living expenses"
            prefix="$"
            suffix="per month"
          />
          <NumberField
            control={form.control}
            name="existingMonthlyRepayments"
            label="Existing loan repayments"
            prefix="$"
            suffix="per month"
            description="Car, personal and other home loans."
          />
          <NumberField
            control={form.control}
            name="existingLoanBalances"
            label="Existing loan balances"
            prefix="$"
            suffix="total"
          />
          <NumberField
            control={form.control}
            name="creditCardLimits"
            label="Credit card limits"
            prefix="$"
            suffix="total"
            description="The limits, not what is owed."
          />
        </Section>

        <Section title="Loan" description="The loan being applied for.">
          <NumberField
            control={form.control}
            name="loanTermYears"
            label="Loan term"
            suffix="years"
            integer
          />
        </Section>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="ghost"
            onClick={() => form.reset(EXAMPLE_CLIENT)}
          >
            Fill example client
          </Button>
          <Button type="button" variant="outline" onClick={onReset}>
            Reset
          </Button>
          <Button type="submit">Calculate</Button>
        </div>
      </form>
    </Form>
  );
}
