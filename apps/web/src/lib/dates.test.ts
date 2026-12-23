import { describe, expect, it } from 'vitest';
import { formatDay, formatWhen } from './dates';

// Local times (no Z), so the test gives the same answer in any time zone.
const now = new Date('2026-12-23T22:55:00');

describe('formatDay', () => {
  it('writes day, short month and year', () => {
    expect(formatDay('2026-12-23T10:00:00')).toBe('23 Dec 2026');
  });
});

describe('formatWhen', () => {
  it('gives the time for today', () => {
    expect(formatWhen('2026-12-23T09:05:00', now)).toMatch(
      /^Today, 9:05\s?am$/i
    );
  });

  it('treats midnight as today', () => {
    expect(formatWhen('2026-12-23T00:00:00', now)).toMatch(/^Today, /);
  });

  it('gives the time for yesterday', () => {
    expect(formatWhen('2026-12-22T16:10:00', now)).toMatch(
      /^Yesterday, 4:10\s?pm$/i
    );
  });

  it('gives only the date for anything older', () => {
    expect(formatWhen('2026-12-21T23:59:00', now)).toBe('21 Dec 2026');
    expect(formatWhen('2026-11-01T00:00:00', now)).toBe('1 Nov 2026');
  });
});
