import type {
  BorrowingPower,
  ClientInputs,
  clientInputsSchema,
  Scenario,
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
  /** The saved scenario these details belong to, if they were saved. */
  scenario: { id: string; name: string } | null;
  /** True while the result on screen is exactly what is stored. */
  isSaved: boolean;
  /** When the stored result was calculated (ISO date); null if not saved. */
  calculatedAt: string | null;
  /** The API says lender rules changed after the stored result was made. */
  lendersChanged: boolean;

  setDraft: (draft: ClientDraft) => void;
  setStep: (step: number) => void;
  /**
   * Stores a fresh calculation and switches to the results. If a saved
   * scenario is open, it now has unsaved changes.
   */
  showResult: (inputs: ClientInputs, result: BorrowingPower) => void;
  /** After a save or recalculation: what is on screen is what is stored. */
  markSaved: (scenario: Scenario) => void;
  /** Loads a saved scenario and shows its stored result. */
  openScenario: (scenario: Scenario, lastStep: number) => void;
  /** After renaming a scenario: if it is the open one, show the new name. */
  renameOpenScenario: (id: string, name: string) => void;
  /** After deleting a scenario: if it is the open one, it is unsaved again. */
  forgetScenario: (id: string) => void;
  /** Back to the form, on the given step, keeping every answer. */
  editDetails: (step: number) => void;
  /** Leaves the form without calculating: the last result and its inputs return. */
  backToResults: () => void;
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
  scenario: null,
  isSaved: false,
  calculatedAt: null,
  lendersChanged: false,

  setDraft: (draft) => set({ draft }),
  setStep: (step) =>
    set((state) => ({
      step,
      furthestStep: Math.max(state.furthestStep, step),
    })),
  showResult: (inputs, result) =>
    set({
      inputs,
      result,
      view: 'results',
      isSaved: false,
      calculatedAt: null,
      lendersChanged: false,
    }),
  markSaved: (scenario) => set(savedState(scenario)),
  openScenario: (scenario, lastStep) =>
    set({
      ...savedState(scenario),
      draft: scenario.inputs,
      step: lastStep,
      furthestStep: lastStep,
      view: 'results',
    }),
  renameOpenScenario: (id, name) =>
    set((state) =>
      state.scenario?.id === id ? { scenario: { id, name } } : {}
    ),
  forgetScenario: (id) =>
    set((state) =>
      state.scenario?.id === id
        ? {
            scenario: null,
            isSaved: false,
            calculatedAt: null,
            lendersChanged: false,
          }
        : {}
    ),
  editDetails: (step) => set({ view: 'form', step }),
  backToResults: () =>
    set((state) =>
      // Edits made since the last calculation are dropped, so the form and
      // the result on screen never disagree.
      state.inputs && state.result
        ? { view: 'results', draft: state.inputs }
        : {}
    ),
  clear: () =>
    set({
      draft: null,
      step: 0,
      furthestStep: 0,
      inputs: null,
      result: null,
      view: 'form',
      scenario: null,
      isSaved: false,
      calculatedAt: null,
      lendersChanged: false,
    }),
}));

/** The part of the state that mirrors a scenario stored in the database. */
function savedState(scenario: Scenario) {
  return {
    scenario: { id: scenario.id, name: scenario.name },
    inputs: scenario.inputs,
    result: scenario.result,
    isSaved: true,
    calculatedAt: scenario.calculatedAt,
    lendersChanged: scenario.lendersChanged,
  };
}
