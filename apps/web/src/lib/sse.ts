/**
 * Splits what has arrived of a server-sent-events stream into the complete
 * `data:` payloads and the unfinished tail.
 *
 * Network chunks do not line up with events: one chunk can hold several
 * events, or stop in the middle of one. So the caller keeps `rest` and puts
 * it in front of the next chunk.
 */
export function splitSseEvents(buffer: string): {
  payloads: string[];
  rest: string;
} {
  // Events are separated by a blank line.
  const blocks = buffer.split('\n\n');
  // The last piece has no blank line after it yet, so it is not complete.
  const rest = blocks.pop() ?? '';
  const payloads = blocks
    .filter((block) => block.startsWith('data: '))
    .map((block) => block.slice('data: '.length));
  return { payloads, rest };
}
