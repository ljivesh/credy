import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/client.js';

export * from './generated/client.js';

/**
 * Creates a Prisma client connected through the `pg` driver adapter.
 * Each app creates one client and reuses it (see apps/web/src/server/db).
 */
export function createPrismaClient(connectionString: string): PrismaClient {
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });
}
