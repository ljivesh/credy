import { describe, expect, it } from 'vitest';
import { splitSseEvents } from './sse';

describe('splitSseEvents', () => {
  it('returns each complete event', () => {
    expect(splitSseEvents('data: {"a":1}\n\ndata: {"a":2}\n\n')).toEqual({
      payloads: ['{"a":1}', '{"a":2}'],
      rest: '',
    });
  });

  it('keeps an unfinished event for the next chunk', () => {
    const first = splitSseEvents('data: {"a":1}\n\ndata: {"a"');
    expect(first).toEqual({ payloads: ['{"a":1}'], rest: 'data: {"a"' });

    // The caller puts the rest in front of what arrives next.
    expect(splitSseEvents(`${first.rest}:2}\n\n`)).toEqual({
      payloads: ['{"a":2}'],
      rest: '',
    });
  });

  it('waits when the chunk stops between the two newlines', () => {
    expect(splitSseEvents('data: {"a":1}\n')).toEqual({
      payloads: [],
      rest: 'data: {"a":1}\n',
    });
  });

  it('keeps newlines that are inside the JSON text', () => {
    // JSON.stringify writes a newline in text as the two characters \ and n.
    const event = `data: ${JSON.stringify({ text: 'one\n\ntwo' })}\n\n`;
    const { payloads } = splitSseEvents(event);
    expect(JSON.parse(payloads[0] ?? '')).toEqual({ text: 'one\n\ntwo' });
  });

  it('ignores blocks that are not data, such as comments', () => {
    expect(splitSseEvents(': keep-alive\n\ndata: 1\n\n')).toEqual({
      payloads: ['1'],
      rest: '',
    });
  });

  it('handles an empty buffer', () => {
    expect(splitSseEvents('')).toEqual({ payloads: [], rest: '' });
  });
});
