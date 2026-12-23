import { env } from '@/env';
import { type PrismaClient, createPrismaClient } from '@credy/db';

/**
 * Reuse one Prisma client across HMR reloads in development, so each code
 * change doesn't open a new connection pool.
 */
const globalForDb = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const db = globalForDb.prisma ?? createPrismaClient(env.DATABASE_URL);

if (env.NODE_ENV !== 'production') globalForDb.prisma = db;
