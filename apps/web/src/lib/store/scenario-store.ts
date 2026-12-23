import type { ClientInputs, clientInputsSchema } from '@credy/schemas';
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
   * The client details last submitted, already validated. null until
   * Calculate is pressed. The results and chat panels read this.
   */
  inputs: ClientInputs | null;

  setDraft: (draft: ClientDraft) => void;
  setStep: (step: number) => void;
  setInputs: (inputs: ClientInputs) => void;
  clear: () => void;
}

// Kept in memory only: it survives moving between pages, not a reload.
// Saved scenarios (in the database) are what persist.
export const useScenarioStore = create<ScenarioState>()((set) => ({
  draft: null,
  step: 0,
  furthestStep: 0,
  inputs: null,

  setDraft: (draft) => set({ draft }),
  setStep: (step) =>
    set((state) => ({
      step,
      furthestStep: Math.max(state.furthestStep, step),
    })),
  setInputs: (inputs) => set({ inputs }),
  clear: () => set({ draft: null, step: 0, furthestStep: 0, inputs: null }),
}));
