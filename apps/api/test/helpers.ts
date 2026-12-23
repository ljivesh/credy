import { newId, PrismaClient } from '@credy/db';
import type { INestApplicationContext } from '@nestjs/common';
import { AUTH, type Auth } from '../src/auth/auth.js';

const PASSWORD = 'Test-passw0rd!';

/** Turns Set-Cookie response headers into a Cookie request header. */
function cookieHeader(headers: Headers): string {
  return headers
    .getSetCookie()
    .map((cookie) => cookie.split(';')[0])
    .join('; ');
}

/**
 * Creates a user through better-auth, the way the web app's sign-up does,
 * and returns the session cookie to send with requests.
 */
export async function createTestUser(
  app: INestApplicationContext,
  role: 'user' | 'admin' = 'user'
) {
  const auth = app.get<Auth>(AUTH);
  const db = app.get(PrismaClient);
  const email = `api-test-${newId().toLowerCase()}@example.com`;

  let { headers } = await auth.api.signUpEmail({
    body: { email, password: PASSWORD, name: 'Api Test' },
    returnHeaders: true,
  });

  if (role === 'admin') {
    // What `pnpm db:make-admin` does, then a fresh sign-in so the cookie
    // carries the new role.
    await db.user.update({ where: { email }, data: { role: 'admin' } });
    ({ headers } = await auth.api.signInEmail({
      body: { email, password: PASSWORD },
      returnHeaders: true,
    }));
  }

  return {
    email,
    cookie: cookieHeader(headers),
    /** Deletes the user; sessions and accounts go with it. */
    remove: async (): Promise<void> => {
      await db.user.deleteMany({ where: { email } });
    },
  };
}
