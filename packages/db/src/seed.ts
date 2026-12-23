import { type LenderRules, lenderRulesSchema } from '@credy/schemas';
import type { PrismaClient } from './generated/client.js';

/** The three made-up lenders from the assignment brief. */
export const SEED_LENDERS: LenderRules[] = [
  {
    name: 'Lender A',
    interestRatePct: 6.09,
    assessmentBufferPct: 3,
    rentalIncomeSharePct: 80,
    cardCommitmentPct: 3,
    minExpensesSingle: 2500,
    minExpensesCouple: 3700,
    minExpensesPerDependant: 900,
    maxDti: 6,
  },
  {
    name: 'Lender B',
    interestRatePct: 5.89,
    assessmentBufferPct: 3,
    rentalIncomeSharePct: 75,
    cardCommitmentPct: 3.8,
    minExpensesSingle: 2700,
    minExpensesCouple: 4000,
    minExpensesPerDependant: 1000,
    maxDti: 7,
  },
  {
    name: 'Lender C',
    interestRatePct: 6.29,
    assessmentBufferPct: 2.5,
    rentalIncomeSharePct: 85,
    cardCommitmentPct: 3,
    minExpensesSingle: 2400,
    minExpensesCouple: 3500,
    minExpensesPerDependant: 800,
    maxDti: 6,
  },
];

/**
 * Adds the seed lenders that are not in the database yet, matched by name.
 * A lender that already exists is left as it is, so running the seed again
 * never overwrites rules someone has edited.
 */
export async function seedLenders(db: PrismaClient): Promise<void> {
  for (const lender of SEED_LENDERS) {
    // Same validation a lender created through the API would get.
    const data = lenderRulesSchema.parse(lender);
    await db.lender.upsert({
      where: { name: data.name },
      create: data,
      update: {},
    });
  }
}
