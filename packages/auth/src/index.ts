import { newId, type PrismaClient } from '@credy/db';
import type { BetterAuthOptions } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';

export interface SharedAuthConfig {
  db: PrismaClient;
  /** BETTER_AUTH_SECRET: signs the session cookies. */
  secret: string;
  /** BETTER_AUTH_URL: the public URL of the web app. */
  baseURL: string;
}

/**
 * The better-auth settings the web app and the API must agree on.
 *
 * The web app (apps/web/src/lib/auth.ts) signs users in and sets the session
 * cookie. The API (apps/api/src/auth) only reads that cookie. Both build a
 * better-auth instance from these options, so a cookie made by one is
 * understood by the other: same secret, same database, same session rules.
 *
 * Plugins are added by each app, because the web app needs one the API does
 * not. Both must include `admin()`, which adds `user.role`.
 */
export function sharedAuthOptions({ db, secret, baseURL }: SharedAuthConfig) {
  return {
    database: prismaAdapter(db, { provider: 'postgresql' }),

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

    session: {
      expiresIn: 60 * 60 * 24 * 7, // 7 days
      updateAge: 60 * 60 * 24, // refresh the expiry once a day
      cookieCache: {
        // The session is also kept in a signed cookie for 5 minutes, so most
        // requests are checked without a database query.
        enabled: true,
        maxAge: 5 * 60,
      },
    },

    trustedOrigins: [baseURL],
    baseURL,
    secret,
  } satisfies BetterAuthOptions;
}
