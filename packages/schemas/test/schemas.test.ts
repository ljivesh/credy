import { describe, expect, it } from 'vitest';
import {
  clientInputsSchema,
  isAdmin,
  lenderRulesSchema,
} from '../src/index.js';

const lenderA = {
  name: 'Lender A',
  interestRatePct: 6.09,
  assessmentBufferPct: 3,
  rentalIncomeSharePct: 80,
  cardCommitmentPct: 3,
  minExpensesSingle: 2500,
  minExpensesCouple: 3700,
  minExpensesPerDependant: 900,
  maxDti: 6,
};

// Case 2 from the brief.
const couple = {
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

/** The messages a schema gives for one bad input. */
function errorsFor(
  schema: typeof lenderRulesSchema | typeof clientInputsSchema,
  input: unknown
) {
  const result = schema.safeParse(input);
  return result.success ? [] : result.error.issues.map((i) => i.message);
}

describe('lenderRulesSchema', () => {
  it('accepts a lender from the brief', () => {
    expect(lenderRulesSchema.parse(lenderA)).toEqual(lenderA);
  });

  it('trims the name and rejects an empty one', () => {
    expect(lenderRulesSchema.parse({ ...lenderA, name: '  Bank  ' }).name).toBe(
      'Bank'
    );
    expect(errorsFor(lenderRulesSchema, { ...lenderA, name: '   ' })).toEqual([
      'Name is required',
    ]);
  });

  it.each([
    [{ interestRatePct: 0 }, 'Interest rate must be above 0%'],
    [{ interestRatePct: -1 }, 'Interest rate cannot be negative'],
    [
      { rentalIncomeSharePct: 101 },
      'Rental income share cannot be more than 100%',
    ],
    [
      { cardCommitmentPct: 3.805 },
      'Credit card commitment can have at most 2 decimal places',
    ],
    [
      { minExpensesSingle: -5 },
      'Minimum living expenses (single) cannot be negative',
    ],
    [
      { minExpensesCouple: 3700.5 },
      'Minimum living expenses (couple) must be a whole dollar amount',
    ],
    [{ maxDti: 0 }, 'Maximum DTI must be above 0'],
    [{ assessmentBufferPct: '3' }, 'Assessment buffer must be a number'],
    [{ assessmentBufferPct: Number.NaN }, 'Assessment buffer must be a number'],
  ])('rejects %o', (change, message) => {
    expect(errorsFor(lenderRulesSchema, { ...lenderA, ...change })).toContain(
      message
    );
  });

  it('allows a zero buffer, rental share and card commitment', () => {
    const result = lenderRulesSchema.safeParse({
      ...lenderA,
      assessmentBufferPct: 0,
      rentalIncomeSharePct: 0,
      cardCommitmentPct: 0,
    });
    expect(result.success).toBe(true);
  });
});

describe('clientInputsSchema', () => {
  it('accepts a client from the brief', () => {
    expect(clientInputsSchema.parse(couple)).toEqual(couple);
  });

  it('defaults the loan term to 30 years', () => {
    const { loanTermYears: _term, ...rest } = couple;
    expect(clientInputsSchema.parse(rest).loanTermYears).toBe(30);
  });

  it('accepts zeros for every amount', () => {
    const result = clientInputsSchema.safeParse({
      ...couple,
      dependants: 0,
      netMonthlyIncome: 0,
      grossAnnualIncome: 0,
      rentalMonthlyIncome: 0,
      declaredMonthlyExpenses: 0,
      existingMonthlyRepayments: 0,
      existingLoanBalances: 0,
      creditCardLimits: 0,
    });
    expect(result.success).toBe(true);
  });

  it.each([
    [{ applicantType: 'family' }, 'Applicant type must be single or couple'],
    [{ dependants: 1.5 }, 'Number of dependants must be a whole number'],
    [{ dependants: -1 }, 'Number of dependants cannot be negative'],
    [{ netMonthlyIncome: -100 }, 'Net monthly income cannot be negative'],
    [{ grossAnnualIncome: '160000' }, 'Gross annual income must be a number'],
    [
      { creditCardLimits: Number.POSITIVE_INFINITY },
      'Credit card limits must be a number',
    ],
    [{ existingLoanBalances: 1e12 }, 'Existing loan balances is too large'],
    [{ loanTermYears: 0 }, 'Loan term must be at least 1 year'],
    [{ loanTermYears: 25.5 }, 'Loan term must be a whole number of years'],
    [{ loanTermYears: 41 }, 'Loan term cannot be more than 40 years'],
  ])('rejects %o', (change, message) => {
    expect(errorsFor(clientInputsSchema, { ...couple, ...change })).toContain(
      message
    );
  });

  it('reports a missing field', () => {
    const { netMonthlyIncome: _income, ...rest } = couple;
    expect(errorsFor(clientInputsSchema, rest)).toEqual([
      'Net monthly income must be a number',
    ]);
  });
});

describe('isAdmin', () => {
  it('is true only for the admin role', () => {
    expect(isAdmin({ role: 'admin' })).toBe(true);
    expect(isAdmin({ role: 'user' })).toBe(false);
    expect(isAdmin({ role: null })).toBe(false);
    expect(isAdmin({})).toBe(false);
    expect(isAdmin(null)).toBe(false);
    expect(isAdmin(undefined)).toBe(false);
    // The admin plugin can store several roles as "a,b"; we do not use that.
    expect(isAdmin({ role: 'user,admin' })).toBe(false);
  });
});
