import { z } from 'zod';
import { borrowingPowerSchema } from './borrowing-power.js';
import { clientInputsSchema } from './client-inputs.js';

export const SCENARIO_NAME_MAX = 80;

/**
 * What the browser sends to save a scenario: a name and the client details.
 * The result is not sent; the API works it out, so a saved figure always
 * comes from the calculator.
 */
export const saveScenarioSchema = z.object({
  name: z
    .string({ error: 'Name is required' })
    .trim()
    .min(1, 'Name is required')
    .max(SCENARIO_NAME_MAX, `Name cannot be longer than ${SCENARIO_NAME_MAX} characters`),
  inputs: clientInputsSchema,
});

/** What the browser sends to rename a scenario. Nothing else changes. */
export const renameScenarioSchema = saveScenarioSchema.pick({ name: true });

/** A saved scenario, as the API returns it. Dates are ISO strings. */
export const scenarioSchema = z.object({
  id: z.string(),
  name: z.string(),
  inputs: clientInputsSchema,
  result: borrowingPowerSchema,
  /** When `result` was calculated. */
  calculatedAt: z.iso.datetime(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  /**
   * True when a lender was added, removed or edited after `calculatedAt`,
   * so recalculating could give a different result.
   */
  lendersChanged: z.boolean(),
});

export type SaveScenario = z.infer<typeof saveScenarioSchema>;
export type RenameScenario = z.infer<typeof renameScenarioSchema>;
export type Scenario = z.infer<typeof scenarioSchema>;
