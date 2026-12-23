import { describe, expect, it } from 'vitest';
import { formatDay } from './dates';

describe('formatDay', () => {
  // A local time (no Z), so the answer is the same in any time zone.
  it('writes day, short month and year', () => {
    expect(formatDay('2026-12-23T10:00:00')).toBe('23 Dec 2026');
  });
});
