import type { PrismaClient } from '@credy/db';
import { SEED_LENDERS } from '@credy/db';
import { ConflictException } from '@nestjs/common';
import { LendersService } from './lenders.service.js';

// A row as Prisma returns it: decimals are objects with toNumber().
const decimal = (value: number) => ({ toNumber: () => value });
const seed = SEED_LENDERS[0];
const row = {
  ...seed,
  id: 'lender-1',
  interestRatePct: decimal(seed.interestRatePct),
  assessmentBufferPct: decimal(seed.assessmentBufferPct),
  rentalIncomeSharePct: decimal(seed.rentalIncomeSharePct),
  cardCommitmentPct: decimal(seed.cardCommitmentPct),
  maxDti: decimal(seed.maxDti),
  active: true,
  createdAt: new Date('2026-01-01'),
  updatedAt: new Date('2026-01-01'),
};

/** A stand-in database holding one active lender. */
function fakeDb(otherActiveLenders: number) {
  const updates: unknown[] = [];
  const db = {
    lender: {
      findUnique: async () => row,
      count: async () => otherActiveLenders,
      update: async (args: { data: object }) => {
        updates.push(args.data);
        return { ...row, active: false };
      },
    },
  } as unknown as PrismaClient;
  return { db, updates };
}

// Run here, not against the real database: it needs a state with no other
// active lender, which would break tests that calculate at the same time.
describe('LendersService.update', () => {
  it('refuses to switch off the last active lender', async () => {
    const { db, updates } = fakeDb(0);
    const service = new LendersService(db);

    await expect(
      service.update('lender-1', { ...seed, active: false })
    ).rejects.toBeInstanceOf(ConflictException);
    expect(updates).toEqual([]);
  });

  it('switches a lender off when another is still active', async () => {
    const { db, updates } = fakeDb(2);
    const service = new LendersService(db);

    const saved = await service.update('lender-1', { ...seed, active: false });
    expect(saved.active).toBe(false);
    expect(updates).toHaveLength(1);
  });
});
