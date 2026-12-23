import type { ClientInputs } from '@credy/schemas';

/** "Couple · 2 dependants": who the client is, in a few words. */
export function describeHousehold(inputs: ClientInputs): string {
  const dependants =
    inputs.dependants === 1 ? '1 dependant' : `${inputs.dependants} dependants`;
  return `${inputs.applicantType === 'couple' ? 'Couple' : 'Single'} · ${dependants}`;
}
