import { type Lender, lenderSchema } from '@credy/schemas';
import { env } from '@/env';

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

/** Calls the NestJS API and returns the JSON body. Throws ApiError on failure. */
async function apiFetch(path: string, init?: RequestInit): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(`${env.NEXT_PUBLIC_API_URL}${path}`, {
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
  return res.json();
}

/** The lenders the calculator compares. */
export async function fetchLenders(): Promise<Lender[]> {
  // Parsed, not cast: the page fails loudly if the API's shape ever changes.
  return lenderSchema.array().parse(await apiFetch('/lenders'));
}
