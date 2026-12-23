import {
  type BorrowingPower,
  borrowingPowerSchema,
  type ClientInputs,
  type Lender,
  lenderSchema,
  type SaveScenario,
  type Scenario,
  scenarioSchema,
} from '@credy/schemas';

// Requests go to this app's own /api/backend path, which next.config.ts
// forwards to the NestJS API. The session cookie travels with them.
const API_BASE = '/api/backend';

/** An error response (or no response) from the NestJS API. */
export class ApiError extends Error {
  constructor(
    message: string,
    /** HTTP status, or 0 when the API could not be reached at all. */
    readonly status: number
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/**
 * Calls the NestJS API and returns the JSON body (undefined when there is
 * none). Throws ApiError on failure.
 */
async function apiFetch(path: string, init?: RequestInit): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...init?.headers },
    });
  } catch {
    throw new ApiError('Could not reach the calculator service.', 0);
  }

  if (!res.ok) {
    // NestJS error bodies look like { statusCode, message }.
    const body = await res.json().catch(() => null);
    const message =
      typeof body?.message === 'string'
        ? body.message
        : `Request failed (${res.status}).`;
    throw new ApiError(message, res.status);
  }
  // 204 No Content, e.g. after a delete.
  if (res.status === 204) return undefined;
  return res.json();
}

/** Every lender and its rules. */
export async function fetchLenders(): Promise<Lender[]> {
  // Parsed, not cast: the page fails loudly if the API's shape ever changes.
  return lenderSchema.array().parse(await apiFetch('/lenders'));
}

/** Asks the API how much each lender will lend this client. */
export async function calculateBorrowingPower(
  inputs: ClientInputs
): Promise<BorrowingPower> {
  const body = await apiFetch('/borrowing-power', {
    method: 'POST',
    body: JSON.stringify(inputs),
  });
  return borrowingPowerSchema.parse(body);
}

/** The signed-in user's saved scenarios, most recently calculated first. */
export async function fetchScenarios(): Promise<Scenario[]> {
  return scenarioSchema.array().parse(await apiFetch('/scenarios'));
}

/** Saves a new scenario. The API calculates and stores the result. */
export async function createScenario(body: SaveScenario): Promise<Scenario> {
  const saved = await apiFetch('/scenarios', {
    method: 'POST',
    body: JSON.stringify(body),
  });
  return scenarioSchema.parse(saved);
}

/** Replaces a saved scenario's name and inputs; the API recalculates. */
export async function updateScenario(
  id: string,
  body: SaveScenario
): Promise<Scenario> {
  const saved = await apiFetch(`/scenarios/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(body),
  });
  return scenarioSchema.parse(saved);
}

/** Renames a saved scenario. Its inputs and stored result are untouched. */
export async function renameScenario(
  id: string,
  name: string
): Promise<Scenario> {
  const saved = await apiFetch(`/scenarios/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ name }),
  });
  return scenarioSchema.parse(saved);
}

/** Works a saved scenario out again with the current lender rules. */
export async function recalculateScenario(id: string): Promise<Scenario> {
  const saved = await apiFetch(
    `/scenarios/${encodeURIComponent(id)}/recalculate`,
    { method: 'POST' }
  );
  return scenarioSchema.parse(saved);
}

export async function deleteScenario(id: string): Promise<void> {
  await apiFetch(`/scenarios/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
