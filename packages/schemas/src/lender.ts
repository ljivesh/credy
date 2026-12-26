import { z } from 'zod';

// Percentages are stored the way the brief writes them: 6.09 means 6.09%.
// Two decimal places is what the `lender` table keeps (Decimal(5, 2)).
function percent(label: string) {
  return z
    .number({ error: `${label} must be a number` })
    .min(0, `${label} cannot be negative`)
    .max(100, `${label} cannot be more than 100%`)
    .multipleOf(0.01, `${label} can have at most 2 decimal places`);
}

// Whole dollars per month.
function dollars(label: string) {
  return z
    .number({ error: `${label} must be a number` })
    .int(`${label} must be a whole dollar amount`)
    .min(0, `${label} cannot be negative`)
    .max(1_000_000, `${label} is too large`);
}

/**
 * One lender's rules: everything the calculator needs to assess a client.
 * This is the shape used to create or edit a lender.
 */
export const lenderRulesSchema = z.object({
  name: z
    .string({ error: 'Name is required' })
    .trim()
    .min(1, 'Name is required')
    .max(100, 'Name must be 100 characters or fewer'),

  /** The lender's actual interest rate, % per year. */
  interestRatePct: percent('Interest rate').gt(
    0,
    'Interest rate must be above 0%'
  ),
  /** Added to the interest rate when working out the servicing limit. */
  assessmentBufferPct: percent('Assessment buffer'),
  /** Share of rental income the lender counts as income. */
  rentalIncomeSharePct: percent('Rental income share'),
  /** Share of total credit card limits counted as a monthly commitment. */
  cardCommitmentPct: percent('Credit card commitment'),

  /** Minimum monthly living expenses for a single applicant. */
  minExpensesSingle: dollars('Minimum living expenses (single)'),
  /** Minimum monthly living expenses for a couple. */
  minExpensesCouple: dollars('Minimum living expenses (couple)'),
  /** Added to the minimum for each dependant. */
  minExpensesPerDependant: dollars('Extra minimum per dependant'),

  /** Maximum debt-to-income: total debt as a multiple of gross annual income. */
  maxDti: z
    .number({ error: 'Maximum DTI must be a number' })
    .gt(0, 'Maximum DTI must be above 0')
    .max(20, 'Maximum DTI cannot be more than 20')
    .multipleOf(0.01, 'Maximum DTI can have at most 2 decimal places'),
});

export type LenderRules = z.infer<typeof lenderRulesSchema>;

/** A lender as stored: its rules plus the database id. */
export const lenderSchema = lenderRulesSchema.extend({
  id: z.string().min(1),
});

export type Lender = z.infer<typeof lenderSchema>;

/**
 * What an admin sends to add a lender or replace one's rules. An inactive
 * lender is kept but left out of new calculations.
 */
export const saveLenderSchema = lenderRulesSchema.extend({
  active: z.boolean({ error: 'Active must be true or false' }).default(true),
});

export type SaveLender = z.infer<typeof saveLenderSchema>;

/** A lender as admins see it: also whether it is in use, and its last edit. */
export const adminLenderSchema = lenderSchema.extend({
  active: z.boolean(),
  /** ISO 8601 time of the last change to its rules. */
  updatedAt: z.string(),
});

export type AdminLender = z.infer<typeof adminLenderSchema>;
