const dayFormat = new Intl.DateTimeFormat('en-AU', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

/** An ISO date string as "23 Dec 2026". */
export function formatDay(iso: string): string {
  return dayFormat.format(new Date(iso));
}

const timeFormat = new Intl.DateTimeFormat('en-AU', {
  hour: 'numeric',
  minute: '2-digit',
});

/**
 * An ISO date string as "Today, 10:55 pm", "Yesterday, 4:10 pm" or, for
 * anything older, "23 Dec 2026". The time matters on recent items: several
 * saved the same day would otherwise all read the same.
 */
export function formatWhen(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const startOfYesterday = new Date(startOfToday);
  startOfYesterday.setDate(startOfYesterday.getDate() - 1);

  if (date >= startOfToday) return `Today, ${timeFormat.format(date)}`;
  if (date >= startOfYesterday) return `Yesterday, ${timeFormat.format(date)}`;
  return formatDay(iso);
}
