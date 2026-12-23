'use client';

import {
  Alert,
  AlertDescription,
  AlertTitle,
} from '@/app/_components/ui/alert';
import { useScenarioStore } from '@/lib/store/scenario-store';

/**
 * Stands in for the results screen until the calculator API exists: it only
 * confirms that the form's values reached the store.
 */
export function SubmittedSummary() {
  const inputs = useScenarioStore((state) => state.inputs);
  if (!inputs) return null;

  return (
    <Alert>
      <AlertTitle>Details captured</AlertTitle>
      <AlertDescription>
        {inputs.applicantType === 'couple' ? 'Couple' : 'Single'} with{' '}
        {inputs.dependants} dependant{inputs.dependants === 1 ? '' : 's'}, over{' '}
        {inputs.loanTermYears} years. The lender comparison will appear here
        once the calculator is connected.
      </AlertDescription>
    </Alert>
  );
}
