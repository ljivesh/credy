import type { ClientInputs } from '@credy/schemas';
import { create } from 'zustand';

interface ScenarioState {
  /**
   * The client details last submitted from the form, already validated.
   * null until the form is submitted. The results and chat panels read this.
   */
  inputs: ClientInputs | null;
  setInputs: (inputs: ClientInputs) => void;
  clear: () => void;
}

// Kept in memory only: it survives moving between pages, not a reload.
// Saved scenarios (in the database) are what persist.
export const useScenarioStore = create<ScenarioState>()((set) => ({
  inputs: null,
  setInputs: (inputs) => set({ inputs }),
  clear: () => set({ inputs: null }),
}));
