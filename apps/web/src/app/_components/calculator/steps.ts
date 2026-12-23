import { formatAud } from '@/lib/money';
import type { ClientDraft } from '@/lib/store/scenario-store';

export type FieldName = keyof ClientDraft;

export interface StepConfig {
  /** Short name shown in the stepper. */
  title: string;
  /** The question shown as the step's heading. */
  question: string;
  help: string;
  /** The form fields on this step; "Next" validates only these. */
  fields: FieldName[];
}

export const STEPS: StepConfig[] = [
  {
    title: 'Applicants',
    question: "Who's applying?",
    help: 'Lenders set minimum living costs by household size.',
    fields: ['applicantType', 'dependants'],
  },
  {
    title: 'Income',
    question: 'What comes in?',
    help: 'For all applicants together, in Australian dollars.',
    fields: ['netMonthlyIncome', 'grossAnnualIncome', 'rentalMonthlyIncome'],
  },
  {
    title: 'Expenses',
    question: 'What goes out?',
    help: 'What the client spends and already owes.',
    fields: [
      'declaredMonthlyExpenses',
      'existingMonthlyRepayments',
      'existingLoanBalances',
      'creditCardLimits',
    ],
  },
  {
    title: 'Loan',
    question: 'How long is the loan?',
    help: 'Pick a term, check the details, then calculate.',
    fields: ['loanTermYears'],
  },
];

export const LAST_STEP = STEPS.length - 1;

/** Labels used in the snapshot panel and the review list. */
export const FIELD_LABELS: Record<FieldName, string> = {
  applicantType: 'Applicant type',
  dependants: 'Dependants',
  netMonthlyIncome: 'Net income',
  grossAnnualIncome: 'Gross income',
  rentalMonthlyIncome: 'Rental income',
  declaredMonthlyExpenses: 'Living expenses',
  existingMonthlyRepayments: 'Loan repayments',
  existingLoanBalances: 'Loan balances',
  creditCardLimits: 'Credit card limits',
  loanTermYears: 'Loan term',
};

/** How a field's value reads in the snapshot and review: "$12,800 / month". */
export const FIELD_UNITS: Partial<Record<FieldName, string>> = {
  netMonthlyIncome: '/ month',
  grossAnnualIncome: '/ year',
  rentalMonthlyIncome: '/ month',
  declaredMonthlyExpenses: '/ month',
  existingMonthlyRepayments: '/ month',
};

/** True when a field has a usable value (not empty, not NaN). */
export function isAnswered(value: unknown): boolean {
  if (typeof value === 'number') return !Number.isNaN(value);
  return value !== undefined && value !== null && value !== '';
}

/** A field's value as text for the snapshot and review, e.g. "$12,800 / month". */
export function formatFieldValue(name: FieldName, draft: ClientDraft): string {
  const value = draft[name];
  if (!isAnswered(value)) return '';

  if (name === 'applicantType') return value === 'couple' ? 'Couple' : 'Single';
  if (name === 'dependants') return String(value);
  if (name === 'loanTermYears') return `${value} years`;

  const unit = FIELD_UNITS[name];
  const amount = formatAud(value as number);
  return unit ? `${amount} ${unit}` : amount;
}
