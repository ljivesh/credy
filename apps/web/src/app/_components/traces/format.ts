/** 840 -> "840 ms", 2350 -> "2.4 s". */
export function formatDuration(ms: number): string {
  return ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`;
}

const timeFormat = new Intl.DateTimeFormat('en-AU', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

/** "24 Dec, 02:41:40 pm", in the viewer's time zone. */
export function formatTime(iso: string): string {
  return timeFormat.format(new Date(iso));
}

const numberFormat = new Intl.NumberFormat('en-AU');

/** "2,400 in · 100 out", or a dash when the provider reported no usage. */
export function formatTokens(
  input: number | null,
  output: number | null
): string {
  if (input === null && output === null) return '—';
  return `${numberFormat.format(input ?? 0)} in · ${numberFormat.format(output ?? 0)} out`;
}
