import { newId } from '@credy/db';
import { afterAll, describe, expect, it } from 'vitest';
import { db } from '@/server/db';
import { auth } from './auth';

// Integration tests: they drive better-auth's HTTP handler against the real
// database (`pnpm db:up && pnpm db:migrate`), so they cover the Prisma adapter
// and the schema together.
const BASE = `${process.env.BETTER_AUTH_URL}/api/auth`;
const email = `auth-test-${newId().toLowerCase()}@example.com`;
const password = 'Sup3r-secret!';

function post(path: string, body: unknown, cookie?: string) {
  return auth.handler(
    new Request(`${BASE}${path}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: process.env.BETTER_AUTH_URL as string,
        ...(cookie ? { cookie } : {}),
      },
      body: JSON.stringify(body),
    })
  );
}

function get(path: string, cookie?: string) {
  return auth.handler(
    new Request(`${BASE}${path}`, { headers: cookie ? { cookie } : {} })
  );
}

/** Turns the Set-Cookie headers of a response into a Cookie request header. */
function cookiesFrom(res: Response) {
  return res.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ');
}

afterAll(async () => {
  await db.user.deleteMany({ where: { email } });
  await db.$disconnect();
});

describe('email + password auth', () => {
  let cookie = '';

  it('signs up, storing the user and a hashed password', async () => {
    const res = await post('/sign-up/email', {
      email,
      password,
      name: 'Auth Test',
    });
    expect(res.status).toBe(200);

    const user = await db.user.findUnique({
      where: { email },
      include: { accounts: true, sessions: true },
    });
    expect(user?.name).toBe('Auth Test');
    expect(user?.accounts).toHaveLength(1);
    expect(user?.accounts[0].providerId).toBe('credential');
    expect(user?.accounts[0].password).not.toBe(password);
    expect(user?.sessions).toHaveLength(1);

    // Every row better-auth creates gets a nanoid, not its own id format.
    const nanoid = /^[A-Za-z0-9_-]{21}$/;
    expect(user?.id).toMatch(nanoid);
    expect(user?.accounts[0].id).toMatch(nanoid);
    expect(user?.sessions[0].id).toMatch(nanoid);
  });

  it('rejects a second sign-up with the same email', async () => {
    const res = await post('/sign-up/email', {
      email,
      password,
      name: 'Auth Test',
    });
    expect(res.status).toBe(422);
  });

  it('rejects a wrong password', async () => {
    const res = await post('/sign-in/email', { email, password: 'Wrong-1!' });
    expect(res.status).toBe(401);
  });

  it('signs in and returns the session for the cookie', async () => {
    const res = await post('/sign-in/email', { email, password });
    expect(res.status).toBe(200);
    cookie = cookiesFrom(res);
    expect(cookie).toContain('better-auth.session_token');

    const session = await (await get('/get-session', cookie)).json();
    expect(session.user.email).toBe(email);
  });

  it('returns no session without a cookie', async () => {
    const session = await (await get('/get-session')).json();
    expect(session).toBeNull();
  });

  it('updates the user name', async () => {
    const res = await post('/update-user', { name: 'New Name' }, cookie);
    expect(res.status).toBe(200);

    const user = await db.user.findUnique({ where: { email } });
    expect(user?.name).toBe('New Name');
  });

  it('counts requests in the rate_limit table', async () => {
    const rows = await db.rateLimit.findMany();
    expect(rows.length).toBeGreaterThan(0);
  });

  describe('roles', () => {
    it('gives a new account the user role', async () => {
      const session = await (await get('/get-session', cookie)).json();
      expect(session.user.role).toBe('user');
    });

    it('does not let sign-up choose the role', async () => {
      const other = `auth-test-${newId().toLowerCase()}@example.com`;
      await post('/sign-up/email', {
        email: other,
        password,
        name: 'Sneaky',
        role: 'admin',
      });

      // Either the request is refused or the role is ignored; never admin.
      const user = await db.user.findUnique({ where: { email: other } });
      expect(user?.role ?? 'user').toBe('user');
      await db.user.deleteMany({ where: { email: other } });
    });

    it('refuses the admin endpoints to a normal user', async () => {
      const res = await get('/admin/list-users', cookie);
      expect(res.status).toBe(403);
    });

    it('refuses the admin endpoints without a session', async () => {
      const res = await get('/admin/list-users');
      expect(res.status).toBe(401);
    });

    it('lets the user in once promoted to admin', async () => {
      // What `pnpm db:make-admin` does.
      await db.user.update({ where: { email }, data: { role: 'admin' } });

      // A new sign-in, because the old cookie caches the role for 5 minutes.
      const signIn = await post('/sign-in/email', { email, password });
      cookie = cookiesFrom(signIn);

      const session = await (await get('/get-session', cookie)).json();
      expect(session.user.role).toBe('admin');

      const res = await get('/admin/list-users', cookie);
      expect(res.status).toBe(200);
    });
  });

  it('refuses to delete the account with a wrong password', async () => {
    const res = await post('/delete-user', { password: 'Wrong-1!' }, cookie);
    expect(res.status).toBe(400);
    expect(await db.user.count({ where: { email } })).toBe(1);
  });

  it('deletes the account, its sessions and its accounts', async () => {
    const user = await db.user.findUniqueOrThrow({ where: { email } });

    const res = await post('/delete-user', { password }, cookie);
    expect(res.status).toBe(200);

    expect(await db.user.count({ where: { email } })).toBe(0);
    expect(await db.session.count({ where: { userId: user.id } })).toBe(0);
    expect(await db.account.count({ where: { userId: user.id } })).toBe(0);
  });
});
