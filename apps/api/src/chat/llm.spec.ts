import { safeLlmError } from './llm.js';

describe('safeLlmError', () => {
  const key = 'sk-live-abc123';

  it('keeps the status and message of a provider error', () => {
    const provider = Object.assign(new Error('Rate limit reached'), {
      status: 429,
      headers: { authorization: `Bearer ${key}` },
    });

    const safe = safeLlmError(provider, key);

    expect(safe.message).toBe(
      'Model request failed (HTTP 429): Rate limit reached'
    );
    // The original object, with its headers, is not carried along.
    expect(JSON.stringify(safe, Object.getOwnPropertyNames(safe))).not.toContain(
      key
    );
  });

  it('removes the API key if the provider echoes it back', () => {
    const provider = new Error(`Incorrect API key provided: ${key}.`);

    expect(safeLlmError(provider, key).message).toBe(
      'Model request failed: Incorrect API key provided: [redacted].'
    );
  });

  it('copes with something that is not an Error', () => {
    expect(safeLlmError('socket hang up', key).message).toBe(
      'Model request failed: socket hang up'
    );
  });
});
