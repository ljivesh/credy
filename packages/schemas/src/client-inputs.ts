import { z } from 'zod';

// "X is required" for a missing value, "X must be a number" for a wrong one.
function numberError(label: string) {
  return (issue: { input?: unknown }) =>
    issue.input === undefined
      ? `${label} is required`
      : `${label} must be a number`;
}

// Amounts are Australian dollars. Cents are allowed; negatives are not.
function money(label: string) {
  return z
    .number({ error: numberError(label) })
    .min(0, `${label} cannot be negative`)
    .max(100_000_000, `${label} is too large`);
}

export const applicantTypeSchema = z.enum(['single', 'couple'], {
  error: 'Applicant type must be single or couple',
});

export type ApplicantType = z.infer<typeof applicantTypeSchema>;

export const DEFAULT_LOAN_TERM_YEARS = 30;

/**
 * The client details a broker enters (section 1 of the brief). The same
 * schema validates the web form and the API request body.
 */
export const clientInputsSchema = z.object({
  applicantType: applicantTypeSchema,
  dependants: z
    .number({ error: numberError('Number of dependants') })
    .int('Number of dependants must be a whole number')
    .min(0, 'Number of dependants cannot be negative')
    .max(20, 'Number of dependants cannot be more than 20'),

  /** Net (after-tax) income of all applicants, per month. */
  netMonthlyIncome: money('Net monthly income'),
  /** Gross income of all applicants, per year. */
  grossAnnualIncome: money('Gross annual income'),
  /** Rental income from investment properties, per month. */
  rentalMonthlyIncome: money('Rental income'),
  /** Declared living expenses, per month. */
  declaredMonthlyExpenses: money('Living expenses'),
  /** Repayments on existing loans (car, personal, other home loans), per month. */
  existingMonthlyRepayments: money('Existing loan repayments'),
  /** Total still owed on existing loans. */
  existingLoanBalances: money('Existing loan balances'),
  /** Total of all credit card limits. */
  creditCardLimits: money('Credit card limits'),

  loanTermYears: z
    .number({ error: numberError('Loan term') })
    .int('Loan term must be a whole number of years')
    .min(1, 'Loan term must be at least 1 year')
    .max(40, 'Loan term cannot be more than 40 years')
    .default(DEFAULT_LOAN_TERM_YEARS),
});

/** Client inputs after validation (loan term always present). */
export type ClientInputs = z.infer<typeof clientInputsSchema>;
