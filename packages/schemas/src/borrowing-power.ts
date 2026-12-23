import { z } from 'zod';

/** Which of the two limits set the maximum borrowing. */
export const limitAppliedSchema = z.enum(['servicing', 'dti']);

export type LimitApplied = z.infer<typeof limitAppliedSchema>;

/**
 * One lender's answer for a client, with the working behind it so a broker
 * can see why lenders differ. Dollar amounts are rounded to the cent, except
 * maxBorrowing, which is rounded down to the nearest $1,000.
 */
export const lenderResultSchema = z.object({
  lenderId: z.string(),
  lenderName: z.string(),

  /** The lender's actual rate, and the rate used to test affordability. */
  interestRatePct: z.number(),
  assessmentRatePct: z.number(),

  /** The lender's minimum monthly living expenses for this household. */
  lenderMinimumExpenses: z.number(),
  /** The higher of the declared expenses and the lender's minimum. */
  livingExpensesUsed: z.number(),
  /** Which of the two was higher. */
  expensesBasis: z.enum(['declared', 'lender_minimum']),

  /** Rental income after the lender's share is applied, per month. */
  rentalIncomeCounted: z.number(),
  /** Credit card limits turned into a monthly commitment. */
  cardCommitment: z.number(),
  /** What is left each month to repay a new loan. Can be negative. */
  monthlySurplus: z.number(),

  /** The loan the surplus can repay at the assessment rate. Never negative. */
  servicingLimit: z.number(),
  /** Gross income × maximum DTI − existing loan balances. Never negative. */
  dtiLimit: z.number(),

  /** The lower of the two limits, rounded down to the nearest $1,000. */
  maxBorrowing: z.number(),
  limitApplied: limitAppliedSchema,
  /** Repayment on maxBorrowing at the actual interest rate, per month. */
  monthlyRepayment: z.number(),
});

export type LenderResult = z.infer<typeof lenderResultSchema>;

/** Every lender's result for one client. */
export const borrowingPowerSchema = z.object({
  /** Best first: highest maxBorrowing, then lowest interest rate. */
  results: z.array(lenderResultSchema),
  /**
   * The lender offering the most, at the lowest rate if several offer that
   * amount. More than one only when amount and rate both tie; empty when no
   * lender will lend anything.
   */
  bestLenderIds: z.array(z.string()),
});

export type BorrowingPower = z.infer<typeof borrowingPowerSchema>;
