'use client';

import {
  type ClientInputs,
  clientInputsSchema,
  DEFAULT_LOAN_TERM_YEARS,
} from '@credy/schemas';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  Loader2,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { MotionConfig, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { type FieldErrors, useForm } from 'react-hook-form';
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from '@/app/_components/ui/alert';
import { Button } from '@/app/_components/ui/button';
import { Form } from '@/app/_components/ui/form';
import { ApiError, calculateBorrowingPower } from '@/lib/api';
import {
  type ClientDraft,
  type ClientFormValues,
  useScenarioStore,
} from '@/lib/store/scenario-store';
import { SnapshotPanel } from './snapshot-panel';
import { Stepper } from './stepper';
import { LAST_STEP, STEPS } from './steps';
import { ApplicantsStep } from './steps/applicants-step';
import { ExpensesStep } from './steps/expenses-step';
import { IncomeStep } from './steps/income-step';
import { LoanStep } from './steps/loan-step';

// Income and expenses start empty so the broker has to enter them. The rest
// start at the values most clients have.
const EMPTY_FORM: ClientDraft = {
  applicantType: 'single',
  dependants: 0,
  rentalMonthlyIncome: 0,
  existingMonthlyRepayments: 0,
  existingLoanBalances: 0,
  creditCardLimits: 0,
  loanTermYears: DEFAULT_LOAN_TERM_YEARS,
};

// Case 2 from the brief: a quick way to see the flow filled in.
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

/** The steps (by index) that have at least one field with an error. */
function stepsWithErrors(errors: FieldErrors<ClientFormValues>): number[] {
  return STEPS.flatMap((step, index) =>
    step.fields.some((name) => errors[name]) ? [index] : []
  );
}

/** What to tell the broker when the calculation request fails. */
function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) return 'You have been signed out. Sign in again.';
    // 0: this app could not be reached. 5xx: it could not reach the API.
    if (error.status === 0 || error.status >= 500) {
      return 'The calculator service is not responding.';
    }
    if (error.status === 400) return 'The service rejected these details.';
  }
  return 'Something went wrong.';
}

export function Wizard() {
  const draft = useScenarioStore((state) => state.draft);
  const step = useScenarioStore((state) => state.step);
  const furthestStep = useScenarioStore((state) => state.furthestStep);
  const setDraft = useScenarioStore((state) => state.setDraft);
  const setStep = useScenarioStore((state) => state.setStep);
  const showResult = useScenarioStore((state) => state.showResult);
  const scenario = useScenarioStore((state) => state.scenario);
  // A result exists when the broker came here through "Edit details".
  const hasResult = useScenarioStore((state) => state.result !== null);
  const backToResults = useScenarioStore((state) => state.backToResults);
  const clear = useScenarioStore((state) => state.clear);

  // One form for all four steps; each step shows some of its fields.
  const form = useForm<ClientFormValues, unknown, ClientInputs>({
    // The same schema the API uses, so both sides agree on what is valid.
    resolver: zodResolver(clientInputsSchema),
    // Coming back to the page resumes where the broker left off.
    defaultValues: draft ?? EMPTY_FORM,
    // Check each field as it is typed in. Not on blur: an error appearing
    // when focus leaves a field moves the page, and a click on a button
    // made at that moment would miss it.
    mode: 'onChange',
  });

  // +1 when moving forward, -1 when moving back: the slide direction.
  const [direction, setDirection] = useState(1);
  const stepContainer = useRef<HTMLDivElement>(null);

  // Keep the store's draft in step with the form.
  useEffect(() => {
    const subscription = form.watch((values) => setDraft(values));
    return () => subscription.unsubscribe();
  }, [form, setDraft]);

  // Put the cursor in the step's first control, so the keyboard alone can
  // drive the flow. Skipped on touch screens, where it would pop the
  // on-screen keyboard open on every step.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the step changes
  useEffect(() => {
    if (!window.matchMedia('(pointer: fine)').matches) return;
    // One frame later: Radix's slider keeps its handle hidden during the
    // first render, and a hidden element cannot take focus.
    const frame = requestAnimationFrame(() => {
      const controls = stepContainer.current?.querySelectorAll<HTMLElement>(
        'input, [role="radio"][aria-checked="true"], [role="slider"]'
      );
      // Radix adds hidden inputs next to its radio and slider controls; skip
      // those (offsetParent is null for an element that is not displayed).
      const first = Array.from(controls ?? []).find(
        (control) =>
          control.offsetParent !== null &&
          control.getAttribute('aria-hidden') !== 'true'
      );
      first?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [step]);

  function goTo(next: number) {
    setDirection(next >= step ? 1 : -1);
    setStep(next);
  }

  async function goNext() {
    // Only this step's fields have to be valid to move on.
    const valid = await form.trigger(STEPS[step].fields, { shouldFocus: true });
    if (valid) goTo(step + 1);
  }

  // The calculation happens in the API; this sends the inputs and waits.
  const calculation = useMutation({
    mutationFn: calculateBorrowingPower,
    onSuccess: (result, inputs) => showResult(inputs, result),
  });

  function onValid(inputs: ClientInputs) {
    calculation.mutate(inputs);
  }

  function onInvalid(errors: FieldErrors<ClientFormValues>) {
    // Something on an earlier step is wrong: go to the first such step.
    const [firstBadStep] = stepsWithErrors(errors);
    if (firstBadStep !== undefined && firstBadStep !== step) goTo(firstBadStep);
  }

  // Pressing Enter in any field submits the form, so Enter means "Next"
  // until the last step, where it means "Calculate".
  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (step < LAST_STEP) {
      void goNext();
    } else {
      void form.handleSubmit(onValid, onInvalid)();
    }
  }

  // Enter only submits from text inputs. The choice cards and the slider are
  // not inputs, so Enter on them is handled here.
  function onKeyDown(event: React.KeyboardEvent<HTMLFormElement>) {
    const target = event.target as HTMLElement;
    const role = target.getAttribute('role');
    if (event.key !== 'Enter' || (role !== 'radio' && role !== 'slider')) {
      return;
    }
    event.preventDefault();

    // Enter on a card that is not chosen yet chooses it; Enter again moves on.
    if (role === 'radio' && target.getAttribute('aria-checked') !== 'true') {
      target.click();
      return;
    }
    event.currentTarget.requestSubmit();
  }

  function onReset() {
    calculation.reset();
    clear();
    form.reset(EMPTY_FORM);
    setDirection(-1);
  }

  function onFillExample() {
    form.reset(EXAMPLE_CLIENT);
    setDraft(EXAMPLE_CLIENT);
    goTo(LAST_STEP);
  }

  const current = STEPS[step];

  return (
    <Form {...form}>
      {/* reducedMotion="user": no sliding for people who turned motion off. */}
      <MotionConfig reducedMotion="user">
        {/* Page heading, with the actions that affect the whole flow. */}
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-1">
            <h1 className="font-semibold text-2xl">
              {scenario?.name ?? 'Borrowing power'}
            </h1>
            <p className="text-muted-foreground text-sm">
              {scenario
                ? 'Editing a saved scenario. Calculate to see the new result.'
                : "Enter the client's details once to see how much each lender will lend."}
            </p>
          </div>
          <div className="flex gap-2">
            {hasResult ? (
              // Editing after a calculation: the way out is back to it.
              // No "Example client" here, which would replace a real
              // client's answers in one click.
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={backToResults}
              >
                <X /> Cancel
              </Button>
            ) : (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onFillExample}
                >
                  <Sparkles /> Example client
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={onReset}
                >
                  <RotateCcw /> Start over
                </Button>
              </>
            )}
          </div>
        </div>

        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_19rem]">
          <form
            onSubmit={onSubmit}
            onKeyDown={onKeyDown}
            noValidate
            className="space-y-6 overflow-hidden rounded-xl border bg-card p-5 sm:p-6"
          >
            <Stepper
              current={step}
              furthest={furthestStep}
              stepsWithErrors={stepsWithErrors(form.formState.errors)}
              onSelect={goTo}
            />

            {/* A new key remounts the block, which replays the slide-in. */}
            <motion.div
              key={step}
              ref={stepContainer}
              initial={{ opacity: 0, x: 32 * direction }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className="space-y-6"
            >
              <div>
                <p className="text-muted-foreground text-xs">
                  Step {step + 1} of {STEPS.length}
                </p>
                <h2 className="font-semibold text-2xl">{current.question}</h2>
                <p className="text-muted-foreground text-sm">{current.help}</p>
              </div>

              {step === 0 && <ApplicantsStep />}
              {step === 1 && <IncomeStep />}
              {step === 2 && <ExpensesStep />}
              {step === 3 && <LoanStep onEdit={goTo} />}
            </motion.div>

            {calculation.isError && (
              <Alert
                variant="destructive"
                role="alert"
                className="dark:border-red-400/50 dark:text-red-400"
              >
                <AlertTitle>Could not calculate</AlertTitle>
                <AlertDescription>
                  {errorMessage(calculation.error)} Your details are still here;
                  press Calculate to try again.
                </AlertDescription>
              </Alert>
            )}

            <div className="flex items-center justify-between gap-2 border-t pt-5">
              {/* No Back on the first step; the empty span keeps Next on the right. */}
              {step === 0 ? (
                <span />
              ) : (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => goTo(step - 1)}
                >
                  <ArrowLeft /> Back
                </Button>
              )}
              <Button type="submit" disabled={calculation.isPending}>
                {step < LAST_STEP && (
                  <>
                    Next <ArrowRight />
                  </>
                )}
                {step === LAST_STEP && !calculation.isPending && 'Calculate'}
                {step === LAST_STEP && calculation.isPending && (
                  <>
                    <Loader2 className="animate-spin" /> Calculating
                  </>
                )}
              </Button>
            </div>
          </form>

          <SnapshotPanel />
        </div>
      </MotionConfig>
    </Form>
  );
}
