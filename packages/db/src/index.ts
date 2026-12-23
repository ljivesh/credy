import { PrismaPg } from '@prisma/adapter-pg';
import { nanoid } from 'nanoid';
import { PrismaClient } from './generated/client.js';

export * from './generated/client.js';

export function createPrismaClient(connectionString: string): PrismaClient {
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}

/**
 * Makes a new primary key: a 21-character, URL-safe nanoid.
 *
 * Every model in schema.prisma has `@default(nanoid())`, so Prisma fills the
 * id in by itself. Call this only where an id is needed before the insert,
 * or where another library creates the row (better-auth does).
 */
export function newId(): string {
  return nanoid();
}

export { toLender } from './lender.js';
export { SEED_LENDERS, seedLenders } from './seed.js';
