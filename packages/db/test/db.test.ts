import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { createPrismaClient } from '../src/index';

// Integration tests: they need the database from docker-compose.yml with
// migrations applied (`pnpm db:up && pnpm db:migrate`).
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL is not set');

const db = createPrismaClient(databaseUrl);
const createdUserIds: string[] = [];

function newUser() {
  const id = randomUUID();
  createdUserIds.push(id);
  return { id, name: 'Test User', email: `db-test-${id}@example.com` };
}

afterAll(async () => {
  await db.user.deleteMany({ where: { id: { in: createdUserIds } } });
  await db.$disconnect();
});

describe('user', () => {
  it('creates a user with defaults filled in', async () => {
    const user = await db.user.create({ data: newUser() });

    expect(user.emailVerified).toBe(false);
    expect(user.image).toBeNull();
    expect(user.createdAt).toBeInstanceOf(Date);
    expect(user.updatedAt).toBeInstanceOf(Date);
  });

  it('reads and updates a user', async () => {
    const data = newUser();
    await db.user.create({ data });

    const updated = await db.user.update({
      where: { email: data.email },
      data: { name: 'Renamed' },
    });
    const found = await db.user.findUnique({ where: { id: data.id } });

    expect(found?.name).toBe('Renamed');
    expect(updated.updatedAt.getTime()).toBeGreaterThanOrEqual(
      updated.createdAt.getTime()
    );
  });

  it('rejects a duplicate email', async () => {
    const data = newUser();
    await db.user.create({ data });

    await expect(
      db.user.create({ data: { ...data, id: randomUUID() } })
    ).rejects.toMatchObject({ code: 'P2002' });
  });
});

describe('relations', () => {
  it('deletes sessions and accounts when the user is deleted', async () => {
    const data = newUser();
    await db.user.create({
      data: {
        ...data,
        sessions: {
          create: {
            id: randomUUID(),
            token: randomUUID(),
            expiresAt: new Date(Date.now() + 60_000),
          },
        },
        accounts: {
          create: {
            id: randomUUID(),
            accountId: data.id,
            providerId: 'credential',
            password: 'hashed',
          },
        },
      },
    });

    await db.user.delete({ where: { id: data.id } });

    expect(await db.session.count({ where: { userId: data.id } })).toBe(0);
    expect(await db.account.count({ where: { userId: data.id } })).toBe(0);
  });

  it('rejects a session for a user that does not exist', async () => {
    await expect(
      db.session.create({
        data: {
          id: randomUUID(),
          token: randomUUID(),
          expiresAt: new Date(),
          userId: 'missing-user',
        },
      })
    ).rejects.toMatchObject({ code: 'P2003' });
  });
});

describe('rate_limit', () => {
  it('stores lastRequest as a bigint', async () => {
    const key = `test-${randomUUID()}`;
    const now = BigInt(Date.now());

    const row = await db.rateLimit.create({
      data: { id: randomUUID(), key, count: 1, lastRequest: now },
    });
    await db.rateLimit.delete({ where: { key } });

    expect(row.lastRequest).toBe(now);
  });
});
