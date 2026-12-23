import type { Lender } from '@credy/schemas';
import type { Lender as LenderRow } from './generated/client.js';

/**
 * Turns a `lender` row into plain numbers. Prisma returns Decimal columns as
 * Decimal objects, which the calculator and JSON responses cannot use as is.
 * Two decimal places fit exactly in a JS number's precision, so nothing is
 * lost in the conversion.
 */
export function toLender(row: LenderRow): Lender {
  return {
    id: row.id,
    name: row.name,
    interestRatePct: row.interestRatePct.toNumber(),
    assessmentBufferPct: row.assessmentBufferPct.toNumber(),
    rentalIncomeSharePct: row.rentalIncomeSharePct.toNumber(),
    cardCommitmentPct: row.cardCommitmentPct.toNumber(),
    minExpensesSingle: row.minExpensesSingle,
    minExpensesCouple: row.minExpensesCouple,
    minExpensesPerDependant: row.minExpensesPerDependant,
    maxDti: row.maxDti.toNumber(),
  };
}
