import {
  type AdminLender,
  adminLenderSchema,
  type BorrowingPower,
  borrowingPowerSchema,
  type ChatEvent,
  type ChatRequest,
  type ClientInputs,
  type Conversation,
  type ConversationSummary,
  type CreatePromptVersion,
  chatEventSchema,
  conversationSchema,
  conversationSummarySchema,
  type Lender,
  lenderSchema,
  type PromptVersion,
  promptVersionsSchema,
  type SaveLender,
  type SaveScenario,
  type Scenario,
  scenarioSchema,
  type Trace,
  type TracePage,
  type TraceStatus,
  tracePageSchema,
  traceSchema,
} from '@credy/schemas';

import { splitSseEvents } from './sse';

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

/**
 * The events that carry part of a reply: which conversation it belongs to,
 * text, or a tool being used.
 */
export type ChatProgress = Extract<
  ChatEvent,
  { type: 'conversation' | 'delta' | 'tool' }
>;

/**
 * Sends a message to the assistant and calls `onProgress` with each
 * piece of the reply as it arrives. Resolves when the reply is complete;
 * throws ApiError if it fails or is cut short. Abort `signal` to stop.
 */
export async function streamChat(
  request: ChatRequest,
  onProgress: (event: ChatProgress) => void,
  signal: AbortSignal
): Promise<void> {
  const res = await fetch(`${API_BASE}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
    signal,
  });
  // Before the stream starts, problems arrive as ordinary JSON errors.
  if (!res.ok || !res.body) {
    const body = await res.json().catch(() => null);
    const message =
      typeof body?.message === 'string'
        ? body.message
        : `Request failed (${res.status}).`;
    throw new ApiError(message, res.status);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    // stream: true keeps a character that was cut in half between chunks.
    buffer += decoder.decode(value, { stream: true });
    const { payloads, rest } = splitSseEvents(buffer);
    buffer = rest;

    for (const payload of payloads) {
      const event = chatEventSchema.parse(JSON.parse(payload));
      if (event.type === 'error') throw new ApiError(event.message, 200);
      if (event.type === 'done') return;
      onProgress(event);
    }
  }
  // The connection closed without a `done` event.
  throw new ApiError('The reply was cut off.', 0);
}

/**
 * The signed-in user's past conversations, most recent first. With a
 * scenario id, only the ones about that scenario.
 */
export async function fetchConversations(
  scenarioId?: string
): Promise<ConversationSummary[]> {
  const query = scenarioId
    ? `?scenarioId=${encodeURIComponent(scenarioId)}`
    : '';
  return conversationSummarySchema
    .array()
    .parse(await apiFetch(`/conversations${query}`));
}

/** One conversation with all its messages. */
export async function fetchConversation(id: string): Promise<Conversation> {
  return conversationSchema.parse(
    await apiFetch(`/conversations/${encodeURIComponent(id)}`)
  );
}

export async function deleteConversation(id: string): Promise<void> {
  await apiFetch(`/conversations/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

/**
 * Admins only: a page of assistant traces, newest first. `cursor` is the
 * previous page's `nextCursor`.
 */
export async function fetchTraces(
  cursor?: string,
  status?: TraceStatus
): Promise<TracePage> {
  const query = new URLSearchParams();
  if (cursor) query.set('cursor', cursor);
  if (status) query.set('status', status);
  const suffix = query.size > 0 ? `?${query}` : '';
  return tracePageSchema.parse(await apiFetch(`/admin/traces${suffix}`));
}

/** Admins only: one trace with every model call and tool run. */
export async function fetchTrace(id: string): Promise<Trace> {
  return traceSchema.parse(
    await apiFetch(`/admin/traces/${encodeURIComponent(id)}`)
  );
}

/** Admins only: every version of the assistant's instructions. */
export async function fetchPromptVersions(): Promise<PromptVersion[]> {
  return promptVersionsSchema.parse(await apiFetch('/admin/prompt'));
}

/** Admins only: saves a new version. Returns the updated list. */
export async function createPromptVersion(
  body: CreatePromptVersion
): Promise<PromptVersion[]> {
  const saved = await apiFetch('/admin/prompt/versions', {
    method: 'POST',
    body: JSON.stringify(body),
  });
  return promptVersionsSchema.parse(saved);
}

/** Admins only: switches the assistant to a version (0 = built in). */
export async function setLivePromptVersion(
  version: number
): Promise<PromptVersion[]> {
  const saved = await apiFetch('/admin/prompt/live', {
    method: 'PUT',
    body: JSON.stringify({ version }),
  });
  return promptVersionsSchema.parse(saved);
}

/** Admins only: every lender, inactive ones too. */
export async function fetchAdminLenders(): Promise<AdminLender[]> {
  return adminLenderSchema.array().parse(await apiFetch('/admin/lenders'));
}

/** Admins only: adds a lender. */
export async function createLender(body: SaveLender): Promise<AdminLender> {
  const saved = await apiFetch('/admin/lenders', {
    method: 'POST',
    body: JSON.stringify(body),
  });
  return adminLenderSchema.parse(saved);
}

/** Admins only: replaces a lender's rules, or switches it on or off. */
export async function updateLender(
  id: string,
  body: SaveLender
): Promise<AdminLender> {
  const saved = await apiFetch(`/admin/lenders/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(body),
  });
  return adminLenderSchema.parse(saved);
}
