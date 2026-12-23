'use client';

import { useScenarioStore } from '@/lib/store/scenario-store';
import { Results } from './results';
import { Wizard } from './wizard';

/** The calculator page: the step-by-step form, or the results after it. */
export function Calculator() {
  const view = useScenarioStore((state) => state.view);
  return view === 'results' ? <Results /> : <Wizard />;
}
