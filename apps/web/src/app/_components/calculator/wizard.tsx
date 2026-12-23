'use client';

import {
  type ClientInputs,
  clientInputsSchema,
  DEFAULT_LOAN_TERM_YEARS,
} from '@credy/schemas';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, ArrowRight, RotateCcw, Sparkles } from 'lucide-react';
import { MotionConfig, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { type FieldErrors, useForm } from 'react-hook-form';
import { Button } from '@/app/_components/ui/button';
import { Form } from '@/app/_components/ui/form';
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

export function Wizard() {
  const draft = useScenarioStore((state) => state.draft);
  const step = useScenarioStore((state) => state.step);
  const furthestStep = useScenarioStore((state) => state.furthestStep);
  const setDraft = useScenarioStore((state) => state.setDraft);
  const setStep = useScenarioStore((state) => state.setStep);
  const setInputs = useScenarioStore((state) => state.setInputs);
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

  function onValid(inputs: ClientInputs) {
    setInputs(inputs);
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
            <h1 className="font-semibold text-2xl">Borrowing power</h1>
            <p className="text-muted-foreground text-sm">
              Enter the client's details once to see how much each lender will
              lend.
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onFillExample}
            >
              <Sparkles /> Example client
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={onReset}>
              <RotateCcw /> Start over
            </Button>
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

            <div className="flex items-center justify-between gap-2 border-t pt-5">
              <Button
                type="button"
                variant="ghost"
                onClick={() => goTo(step - 1)}
                disabled={step === 0}
              >
                <ArrowLeft /> Back
              </Button>
              <Button type="submit">
                {step < LAST_STEP ? (
                  <>
                    Next <ArrowRight />
                  </>
                ) : (
                  'Calculate'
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
