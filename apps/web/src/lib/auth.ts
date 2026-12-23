import { newId } from '@credy/db';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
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
 */
export const auth = betterAuth({
  database: prismaAdapter(db, {
    provider: 'postgresql',
  }),

  advanced: {
    database: {
      // Same id format as the rest of the database (nanoid).
      generateId: () => newId(),
    },
  },

  emailAndPassword: {
    enabled: true,
  },

  user: {
    deleteUser: {
      // The client must send the current password with the delete request.
      enabled: true,
    },
  },

  trustedOrigins: [env.BETTER_AUTH_URL],

  // admin: adds user.role ("user" by default, "admin" for admins) and the
  // /api/auth/admin/* endpoints, which only admins can call.
  // nextCookies must stay last: it lets server actions set auth cookies.
  plugins: [admin(), nextCookies()],

  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // refresh the expiry once a day
    cookieCache: {
      enabled: true,
      maxAge: 5 * 60,
    },
  },

  rateLimit: {
    enabled: true,
    window: Number(env.RATE_LIMIT_TIME_WINDOW),
    max: Number(env.RATE_LIMIT_MAX_REQUESTS),
    storage: 'database',
    modelName: 'rateLimit',
  },

  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
});
