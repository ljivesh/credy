import { describe, expect, it } from 'vitest';
import { formatAud, formatMoney, formatMoneyText, parseMoney } from './money';

describe('formatMoneyText', () => {
  it.each([
    ['', ''],
    ['5', '5'],
    ['999', '999'],
    ['1000', '1,000'],
    ['12800', '12,800'],
    ['1234567', '1,234,567'],
    ['12,800', '12,800'],
    ['1,28,00', '12,800'],
    ['$1 200', '1,200'],
    ['007', '7'],
    ['0', '0'],
    ['12.', '12.'],
    ['12.5', '12.5'],
    ['1200.505', '1,200.50'],
    ['1.2.3', '1.23'],
    ['.5', '.5'],
    ['-500', '-500'],
    ['-', '-'],
    ['5-00', '500'],
    ['abc', ''],
  ])('%j -> %j', (typed, shown) => {
    expect(formatMoneyText(typed)).toBe(shown);
  });
});

describe('parseMoney', () => {
  it('is undefined for an empty box', () => {
    expect(parseMoney('')).toBeUndefined();
    expect(parseMoney('  ')).toBeUndefined();
  });

  it.each([
    ['12,800', 12800],
    ['1,200.50', 1200.5],
    ['12.', 12],
    ['.5', 0.5],
    ['0', 0],
    ['-500', -500],
    ['$2,400', 2400],
  ])('%j -> %d', (text, value) => {
    expect(parseMoney(text)).toBe(value);
  });

  it('is NaN for text that is not a number', () => {
    expect(parseMoney('-')).toBeNaN();
    expect(parseMoney('.')).toBeNaN();
  });
});

describe('formatMoney', () => {
  it('shows a form value the way the box would', () => {
    expect(formatMoney(12800)).toBe('12,800');
    expect(formatMoney(0)).toBe('0');
    expect(formatMoney(1200.5)).toBe('1,200.5');
    expect(formatMoney(undefined)).toBe('');
    expect(formatMoney(Number.NaN)).toBe('');
  });

  it('round-trips with parseMoney', () => {
    for (const value of [0, 7, 650, 12800, 160000, 99999999, 1234.56]) {
      expect(parseMoney(formatMoney(value))).toBe(value);
    }
  });
});

describe('formatAud', () => {
  it('formats dollars, with cents only when there are some', () => {
    expect(formatAud(12800)).toBe('$12,800');
    expect(formatAud(0)).toBe('$0');
    expect(formatAud(37.1)).toBe('$37.10');
  });
});
