import type {
  BorrowingPower,
  ClientInputs,
  clientInputsSchema,
} from '@credy/schemas';
import type { z } from 'zod';
import { create } from 'zustand';

/** The form's fields, as react-hook-form types them. */
export type ClientFormValues = z.input<typeof clientInputsSchema>;

/** The form while it is being filled in: any field may still be empty. */
export type ClientDraft = Partial<ClientFormValues>;

interface ScenarioState {
  /** What is in the form right now, valid or not. */
  draft: ClientDraft | null;
  /** The step the broker is on (0-based). */
  step: number;
  /** The furthest step reached; the stepper lets you jump back up to here. */
  furthestStep: number;
  /**
   * The client details last calculated, and what the API answered for them.
   * Both null until Calculate succeeds. They always belong together.
   */
  inputs: ClientInputs | null;
  result: BorrowingPower | null;
  /** Which screen is showing: the step-by-step form or the comparison. */
  view: 'form' | 'results';

  setDraft: (draft: ClientDraft) => void;
  setStep: (step: number) => void;
  /** Stores a finished calculation and switches to the results. */
  showResult: (inputs: ClientInputs, result: BorrowingPower) => void;
  /** Back to the form, on the given step, keeping every answer. */
  editDetails: (step: number) => void;
  clear: () => void;
}

// Kept in memory only: it survives moving between pages, not a reload.
// Saved scenarios (in the database) are what persist.
export const useScenarioStore = create<ScenarioState>()((set) => ({
  draft: null,
  step: 0,
  furthestStep: 0,
  inputs: null,
  result: null,
  view: 'form',

  setDraft: (draft) => set({ draft }),
  setStep: (step) =>
    set((state) => ({
      step,
      furthestStep: Math.max(state.furthestStep, step),
    })),
  showResult: (inputs, result) => set({ inputs, result, view: 'results' }),
  editDetails: (step) => set({ view: 'form', step }),
  clear: () =>
    set({
      draft: null,
      step: 0,
      furthestStep: 0,
      inputs: null,
      result: null,
      view: 'form',
    }),
}));
