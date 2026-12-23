import type {
  BorrowingPower,
  ClientInputs,
  Lender,
  LenderResult,
} from '@credy/schemas';

/**
 * The borrowing power calculation from section 3 of the brief. Pure
 * functions: no database, no NestJS, so they are easy to test and to reuse
 * (the REST endpoint and the AI assistant's tool both call them).
 */

const MONTHS_PER_YEAR = 12;
const BORROWING_STEP = 1000;

/** An annual percentage (6.09) as a monthly rate (0.005075). */
function monthlyRate(annualPct: number): number {
  return annualPct / 100 / MONTHS_PER_YEAR;
}

/** Rounds dollars to the cent. */
function toCents(amount: number): number {
  return Math.round(amount * 100) / 100;
}

/**
 * The monthly principal-and-interest repayment on a loan:
 * P × r / (1 − (1 + r)^−n).
 */
export function monthlyRepayment(
  principal: number,
  annualRatePct: number,
  termYears: number
): number {
  const r = monthlyRate(annualRatePct);
  const n = termYears * MONTHS_PER_YEAR;
  // At 0% the formula divides by zero; the loan is just repaid evenly.
  if (r === 0) return principal / n;
  return (principal * r) / (1 - (1 + r) ** -n);
}

/**
 * The reverse: the largest loan a monthly repayment can pay off,
 * repayment × (1 − (1 + r)^−n) / r.
 */
export function loanForRepayment(
  repayment: number,
  annualRatePct: number,
  termYears: number
): number {
  const r = monthlyRate(annualRatePct);
  const n = termYears * MONTHS_PER_YEAR;
  if (r === 0) return repayment * n;
  return (repayment * (1 - (1 + r) ** -n)) / r;
}

/** How much one lender will lend one client, with the working. */
export function calculateForLender(
  inputs: ClientInputs,
  lender: Lender
): LenderResult {
  // 1. Living expenses: the higher of declared and the lender's minimum.
  const baseMinimum =
    inputs.applicantType === 'couple'
      ? lender.minExpensesCouple
      : lender.minExpensesSingle;
  const lenderMinimumExpenses =
    baseMinimum + lender.minExpensesPerDependant * inputs.dependants;
  const livingExpensesUsed = Math.max(
    inputs.declaredMonthlyExpenses,
    lenderMinimumExpenses
  );

  // 2. Monthly surplus: what is left to repay a new loan.
  // Multiply before dividing by 100: 15000 × 3.8 / 100 is exactly 570,
  // while 15000 × 0.038 picks up a floating-point error.
  const rentalIncomeCounted =
    (inputs.rentalMonthlyIncome * lender.rentalIncomeSharePct) / 100;
  const cardCommitment =
    (inputs.creditCardLimits * lender.cardCommitmentPct) / 100;
  const monthlySurplus =
    inputs.netMonthlyIncome +
    rentalIncomeCounted -
    livingExpensesUsed -
    inputs.existingMonthlyRepayments -
    cardCommitment;

  // 3. Servicing limit: the loan the surplus repays at the buffered rate.
  const assessmentRatePct = lender.interestRatePct + lender.assessmentBufferPct;
  const servicingLimit =
    monthlySurplus > 0
      ? loanForRepayment(monthlySurplus, assessmentRatePct, inputs.loanTermYears)
      : 0;

  // 4. DTI limit. Existing debts can already exceed it; then it is $0.
  const dtiLimit = Math.max(
    0,
    inputs.grossAnnualIncome * lender.maxDti - inputs.existingLoanBalances
  );

  // 5. Maximum borrowing: the lower limit, rounded down to $1,000.
  // On a tie the servicing limit is named, as in the brief's $0 cases.
  const limitApplied = servicingLimit <= dtiLimit ? 'servicing' : 'dti';
  const lowerLimit = Math.min(servicingLimit, dtiLimit);
  const maxBorrowing =
    Math.floor(lowerLimit / BORROWING_STEP) * BORROWING_STEP;

  // 6. Repayment on that amount at the actual rate (no buffer).
  const repayment = monthlyRepayment(
    maxBorrowing,
    lender.interestRatePct,
    inputs.loanTermYears
  );

  return {
    lenderId: lender.id,
    lenderName: lender.name,
    interestRatePct: lender.interestRatePct,
    // toCents also tidies sums like 6.09 + 3 = 9.090000000000002.
    assessmentRatePct: toCents(assessmentRatePct),
    lenderMinimumExpenses,
    livingExpensesUsed,
    expensesBasis:
      inputs.declaredMonthlyExpenses >= lenderMinimumExpenses
        ? 'declared'
        : 'lender_minimum',
    rentalIncomeCounted: toCents(rentalIncomeCounted),
    cardCommitment: toCents(cardCommitment),
    monthlySurplus: toCents(monthlySurplus),
    servicingLimit: toCents(servicingLimit),
    dtiLimit: toCents(dtiLimit),
    maxBorrowing,
    limitApplied,
    monthlyRepayment: toCents(repayment),
  };
}

/**
 * Every lender's result for one client, best first: the highest maximum
 * borrowing, and on a tie the lower interest rate (the same loan for
 * less). The best lender is the first one; several share that only when
 * they tie on both the amount and the rate.
 */
export function compareLenders(
  inputs: ClientInputs,
  lenders: Lender[]
): BorrowingPower {
  const results = lenders
    .map((lender) => calculateForLender(inputs, lender))
    .sort(
      (a, b) =>
        b.maxBorrowing - a.maxBorrowing ||
        a.interestRatePct - b.interestRatePct ||
        a.lenderName.localeCompare(b.lenderName)
    );

  const top = results[0];
  // Nobody is "best" when no lender will lend anything.
  const bestLenderIds =
    top && top.maxBorrowing > 0
      ? results
          .filter(
            (result) =>
              result.maxBorrowing === top.maxBorrowing &&
              result.interestRatePct === top.interestRatePct
          )
          .map((result) => result.lenderId)
      : [];

  return { results, bestLenderIds };
}
