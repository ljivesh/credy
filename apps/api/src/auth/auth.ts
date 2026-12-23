import { sharedAuthOptions } from '@credy/auth';
import type { PrismaClient } from '@credy/db';
import { betterAuth } from 'better-auth';
import { admin } from 'better-auth/plugins';

/** Injection token for the better-auth instance. */
export const AUTH = Symbol('AUTH');

/**
 * The API's better-auth instance. The web app signs users in; this one is
 * only used to read and verify the session cookie on incoming requests
 * (see SessionGuard). It mounts no /api/auth routes.
 */
export function createAuth(db: PrismaClient, secret: string, baseURL: string) {
  return betterAuth({
    ...sharedAuthOptions({ db, secret, baseURL }),
    // Needed so the session's user carries `role`.
    plugins: [admin()],
  });
}

export type Auth = ReturnType<typeof createAuth>;

/** The signed-in user and their session, as better-auth returns them. */
export type AuthSession = NonNullable<
  Awaited<ReturnType<Auth['api']['getSession']>>
>;
export type AuthUser = AuthSession['user'];
