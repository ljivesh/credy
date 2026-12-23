import { lendersChangedSince } from './lenders-changed.js';

const calculatedAt = new Date('2026-06-01T12:00:00Z');
const before = new Date('2026-05-01T00:00:00Z');
const after = new Date('2026-06-02T00:00:00Z');

const lenders = [
  { id: 'a', updatedAt: before },
  { id: 'b', updatedAt: before },
];

describe('lendersChangedSince', () => {
  it('is false when the same lenders are untouched', () => {
    expect(lendersChangedSince(calculatedAt, ['a', 'b'], lenders)).toBe(false);
  });

  it('is false for a lender edited at the very moment of calculation', () => {
    const sameMoment = [lenders[0], { id: 'b', updatedAt: calculatedAt }];
    expect(lendersChangedSince(calculatedAt, ['a', 'b'], sameMoment)).toBe(
      false
    );
  });

  it('is true when a lender was edited afterwards', () => {
    const edited = [lenders[0], { id: 'b', updatedAt: after }];
    expect(lendersChangedSince(calculatedAt, ['a', 'b'], edited)).toBe(true);
  });

  it('is true when a lender was added', () => {
    // Backdated on purpose: the id check must catch it, not the timestamp.
    const added = [...lenders, { id: 'c', updatedAt: before }];
    expect(lendersChangedSince(calculatedAt, ['a', 'b'], added)).toBe(true);
  });

  it('is true when a lender was removed', () => {
    expect(lendersChangedSince(calculatedAt, ['a', 'b'], [lenders[0]])).toBe(
      true
    );
  });

  it('is true when one lender was swapped for another', () => {
    const swapped = [lenders[0], { id: 'z', updatedAt: before }];
    expect(lendersChangedSince(calculatedAt, ['a', 'b'], swapped)).toBe(true);
  });

  it('is false when there were and are no lenders', () => {
    expect(lendersChangedSince(calculatedAt, [], [])).toBe(false);
  });
});
