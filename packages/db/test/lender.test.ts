import { lenderSchema } from '@credy/schemas';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createPrismaClient,
  newId,
  SEED_LENDERS,
  seedLenders,
  toLender,
} from '../src/index';

// Integration tests against the real database (`pnpm db:up && pnpm db:migrate`).
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL is not set');

const db = createPrismaClient(databaseUrl);

// Lenders these tests create get this prefix, so cleanup never touches the
// seeded ones.
const prefix = `test-${newId()}`;
const testLender = (name: string) => ({
  ...SEED_LENDERS[0],
  name: `${prefix}-${name}`,
});

beforeAll(async () => {
  await seedLenders(db);
});

afterAll(async () => {
  await db.lender.deleteMany({ where: { name: { startsWith: prefix } } });
  await db.$disconnect();
});

describe('seedLenders', () => {
  it("stores the brief's three lenders with their exact rules", async () => {
    const rows = await db.lender.findMany({
      where: { name: { in: SEED_LENDERS.map((l) => l.name) } },
      orderBy: { name: 'asc' },
    });

    // Compare without ids: the seed data has none.
    const stored = rows.map((row) => {
      const { id: _id, ...rules } = toLender(row);
      return rules;
    });
    expect(stored).toEqual(SEED_LENDERS);
  });

  it('adds nothing when run again', async () => {
    const before = await db.lender.findMany({ orderBy: { name: 'asc' } });
    await seedLenders(db);
    const after = await db.lender.findMany({ orderBy: { name: 'asc' } });

    // Same rows, same ids, same updatedAt: nothing was inserted or rewritten.
    expect(after).toEqual(before);
  });
});

describe('lender table', () => {
  it('fills in a nanoid and timestamps', async () => {
    const row = await db.lender.create({ data: testLender('defaults') });

    expect(row.id).toMatch(/^[A-Za-z0-9_-]{21}$/);
    expect(row.createdAt).toBeInstanceOf(Date);
    expect(row.updatedAt).toBeInstanceOf(Date);
  });

  it('keeps two decimal places and gives back a valid lender', async () => {
    const row = await db.lender.create({
      data: { ...testLender('decimals'), cardCommitmentPct: 3.85, maxDti: 6.5 },
    });
    const lender = toLender(row);

    expect(lender.cardCommitmentPct).toBe(3.85);
    expect(lender.maxDti).toBe(6.5);
    expect(lenderSchema.safeParse(lender).success).toBe(true);
  });

  it('rejects a second lender with the same name', async () => {
    const data = testLender('duplicate');
    await db.lender.create({ data });

    await expect(db.lender.create({ data })).rejects.toMatchObject({
      code: 'P2002',
    });
  });

  it('rejects a percentage too large for the column', async () => {
    // Decimal(5, 2) holds up to 999.99.
    await expect(
      db.lender.create({
        data: { ...testLender('overflow'), interestRatePct: 1000 },
      })
    ).rejects.toThrow();
  });
});
