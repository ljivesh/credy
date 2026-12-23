import { PrismaClient, SEED_LENDERS, seedLenders } from '@credy/db';
import { lenderSchema } from '@credy/schemas';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { createTestUser } from './helpers.js';

// Boots the whole app against the real database.
describe('lenders (e2e)', () => {
  let app: INestApplication<App>;
  let user: Awaited<ReturnType<typeof createTestUser>>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    // Make sure the three seed lenders exist.
    await seedLenders(moduleRef.get(PrismaClient));
    app = moduleRef.createNestApplication();
    await app.init();
    user = await createTestUser(app);
  });

  afterAll(async () => {
    await user.remove();
    await app.close();
  });

  it('GET /lenders returns valid lenders with plain numbers', async () => {
    const res = await request(app.getHttpServer())
      .get('/lenders')
      .set('Cookie', user.cookie)
      .expect(200);

    // Every item matches the shared schema (numbers, not Decimal strings).
    const lenders = lenderSchema.array().parse(res.body);

    const { id: _id, ...lenderA } = lenders.find(
      (l) => l.name === 'Lender A'
    ) ?? { id: '' };
    expect(lenderA).toEqual(SEED_LENDERS[0]);
  });

  it('GET /lenders is sorted by name', async () => {
    const res = await request(app.getHttpServer())
      .get('/lenders')
      .set('Cookie', user.cookie)
      .expect(200);
    const names: string[] = res.body.map((l: { name: string }) => l.name);

    // Only the seed lenders are compared, so other rows cannot break this.
    const seedNames = SEED_LENDERS.map((l) => l.name);
    expect(names.filter((name) => seedNames.includes(name))).toEqual(seedNames);
  });
});
