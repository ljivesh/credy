import { sharedAuthOptions } from '@credy/auth';
import { betterAuth } from 'better-auth';
import { nextCookies } from 'better-auth/next-js';
import { admin } from 'better-auth/plugins';
import { env } from '@/env';
import { db } from '@/server/db';

/**
 * Authentication, using better-auth.
 *
 * - Users, sessions and accounts are stored in PostgreSQL through Prisma
 *   (schema in packages/db/prisma/schema.prisma)
 * - Email + password sign-in only
 * - Two roles, user and admin (make an admin with `pnpm db:make-admin <email>`)
 * - Requests to /api/auth are rate limited, with counters kept in the database
 *
 * The session settings come from @credy/auth, because the NestJS API reads
 * the same session cookie and has to agree on them.
 */
export const auth = betterAuth({
  ...sharedAuthOptions({
    db,
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
  }),

  // admin: adds user.role ("user" by default, "admin" for admins) and the
  // /api/auth/admin/* endpoints, which only admins can call.
  // nextCookies must stay last: it lets server actions set auth cookies.
  plugins: [admin(), nextCookies()],

  rateLimit: {
    enabled: true,
    window: Number(env.RATE_LIMIT_TIME_WINDOW),
    max: Number(env.RATE_LIMIT_MAX_REQUESTS),
    storage: 'database',
    modelName: 'rateLimit',
  },
});
