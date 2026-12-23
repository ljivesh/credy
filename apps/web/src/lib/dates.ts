const dayFormat = new Intl.DateTimeFormat('en-AU', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

/** An ISO date string as "23 Dec 2026". */
export function formatDay(iso: string): string {
  return dayFormat.format(new Date(iso));
}
