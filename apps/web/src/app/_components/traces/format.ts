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

/** "1,234". */
export function formatCount(value: number): string {
  return numberFormat.format(value);
}

/** 3859 -> "3.9k", 840 -> "840". For tight spaces. */
export function formatCompact(value: number): string {
  return value < 1000 ? String(value) : `${(value / 1000).toFixed(1)}k`;
}

/** "just now", "5 min ago", "3 h ago", then the date. */
export function formatAgo(iso: string, now = Date.now()): string {
  const seconds = Math.round((now - Date.parse(iso)) / 1000);
  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86_400) return `${Math.floor(seconds / 3600)} h ago`;
  return formatTime(iso);
}

/** "built-in" for version 0, otherwise "v3". */
export function promptLabel(version: number): string {
  return version === 0 ? 'built-in' : `v${version}`;
}
