import { PrismaClient } from '@credy/db';
import { Controller, Get, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { AdminOnly } from '../src/auth/decorators.js';
import { createTestUser } from './helpers.js';

// A route that exists only in this test, to exercise @AdminOnly().
@Controller('admin-probe')
class AdminProbeController {
  @AdminOnly()
  @Get()
  probe() {
    return { ok: true };
  }
}

type TestUser = Awaited<ReturnType<typeof createTestUser>>;

// Boots the whole app against the real database. Users are created through
// better-auth exactly as the web app creates them.
describe('auth (e2e)', () => {
  let app: INestApplication<App>;
  let user: TestUser;
  let adminUser: TestUser;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [AdminProbeController],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();

    user = await createTestUser(app);
    adminUser = await createTestUser(app, 'admin');
  });

  afterAll(async () => {
    await user.remove();
    await adminUser.remove();
    await app.close();
  });

  const get = (path: string, cookie?: string) => {
    const req = request(app.getHttpServer()).get(path);
    return cookie ? req.set('Cookie', cookie) : req;
  };

  describe('without a session', () => {
    it('refuses protected routes with 401', async () => {
      await get('/me').expect(401);
      await get('/lenders').expect(401);
      await get('/admin-probe').expect(401);
    });

    it('still serves routes marked @Public()', async () => {
      await get('/health').expect(200);
    });

    it('answers 404 for a route that does not exist', async () => {
      // No route matched, so there is nothing for the guard to protect.
      await get('/missing').expect(404);
    });
  });

  describe('with a session cookie from better-auth', () => {
    it('knows who is calling', async () => {
      const res = await get('/me', user.cookie).expect(200);
      expect(res.body).toMatchObject({ email: user.email, role: 'user' });
      expect(res.body.id).toMatch(/^[A-Za-z0-9_-]{21}$/);
    });

    it('lets the user reach protected routes', async () => {
      await get('/lenders', user.cookie).expect(200);
    });

    it('refuses @AdminOnly() routes to a normal user with 403', async () => {
      await get('/admin-probe', user.cookie).expect(403);
    });

    it('lets an admin into @AdminOnly() routes', async () => {
      const me = await get('/me', adminUser.cookie).expect(200);
      expect(me.body.role).toBe('admin');
      await get('/admin-probe', adminUser.cookie).expect(200, { ok: true });
    });
  });

  describe('with a bad cookie', () => {
    it('refuses a cookie whose signature was tampered with', async () => {
      const tampered = user.cookie.replace(/.{6}(?=;|$)/g, 'AAAAAA');
      await get('/me', tampered).expect(401);
    });

    it('refuses a made-up session token', async () => {
      await get('/me', 'better-auth.session_token=not-a-real-token').expect(
        401
      );
    });

    it('refuses the token of a session that was deleted', async () => {
      const gone = await createTestUser(app);
      // Only the token cookie: the 5-minute cached copy of the session
      // (better-auth.session_data) would still be accepted until it expires.
      const tokenOnly = gone.cookie
        .split('; ')
        .filter((part) => part.startsWith('better-auth.session_token='))
        .join('; ');
      await get('/me', tokenOnly).expect(200);

      await app.get(PrismaClient).session.deleteMany({
        where: { user: { email: gone.email } },
      });
      await get('/me', tokenOnly).expect(401);
      await gone.remove();
    });
  });
});
