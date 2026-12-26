import { newId, PrismaClient, SEED_LENDERS, seedLenders } from '@credy/db';
import { adminLenderSchema, borrowingPowerSchema } from '@credy/schemas';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { createTestUser } from './helpers.js';

// Lenders these tests create get this prefix, so cleanup never touches the
// seeded ones. They are all created inactive: other test files run against
// the same database and expect calculations to use the seed lenders only.
const prefix = `test-${newId()}`;
const rules = (name: string) => ({
  ...SEED_LENDERS[0],
  name: `${prefix}-${name}`,
  active: false,
});

// Boots the whole app against the real database.
describe('admin lenders (e2e)', () => {
  let app: INestApplication<App>;
  let db: PrismaClient;
  let admin: Awaited<ReturnType<typeof createTestUser>>;
  let user: Awaited<ReturnType<typeof createTestUser>>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    db = moduleRef.get(PrismaClient);
    await seedLenders(db);
    app = moduleRef.createNestApplication();
    await app.init();
    admin = await createTestUser(app, 'admin');
    user = await createTestUser(app);
  });

  afterAll(async () => {
    await db.lender.deleteMany({ where: { name: { startsWith: prefix } } });
    await admin.remove();
    await user.remove();
    await app.close();
  });

  const server = () => request(app.getHttpServer());
  const create = (body: object) =>
    server().post('/admin/lenders').set('Cookie', admin.cookie).send(body);
  const update = (id: string, body: object) =>
    server().put(`/admin/lenders/${id}`).set('Cookie', admin.cookie).send(body);

  it('is for admins only', async () => {
    await server().get('/admin/lenders').expect(401);
    await server().get('/admin/lenders').set('Cookie', user.cookie).expect(403);
    await server()
      .post('/admin/lenders')
      .set('Cookie', user.cookie)
      .send(rules('not-allowed'))
      .expect(403);
    await server()
      .put('/admin/lenders/any')
      .set('Cookie', user.cookie)
      .send(rules('not-allowed'))
      .expect(403);
  });

  it('adds a lender and lists it for admins', async () => {
    const res = await create(rules('added')).expect(201);
    const added = adminLenderSchema.parse(res.body);
    expect(added).toMatchObject(rules('added'));

    const list = await server()
      .get('/admin/lenders')
      .set('Cookie', admin.cookie)
      .expect(200);
    const all = adminLenderSchema.array().parse(list.body);
    expect(all.map((l) => l.id)).toContain(added.id);
    // The seed lenders are there too, and active.
    expect(all.find((l) => l.name === 'Lender A')?.active).toBe(true);
  });

  it('leaves an inactive lender out of /lenders and of calculations', async () => {
    const name = rules('inactive').name;
    await create(rules('inactive')).expect(201);

    const lenders = await server()
      .get('/lenders')
      .set('Cookie', user.cookie)
      .expect(200);
    expect(lenders.body.map((l: { name: string }) => l.name)).not.toContain(
      name
    );

    const res = await server()
      .post('/borrowing-power')
      .set('Cookie', user.cookie)
      .send({
        applicantType: 'single',
        dependants: 0,
        netMonthlyIncome: 7000,
        grossAnnualIncome: 110000,
        rentalMonthlyIncome: 0,
        declaredMonthlyExpenses: 2800,
        existingMonthlyRepayments: 0,
        existingLoanBalances: 0,
        creditCardLimits: 0,
        loanTermYears: 30,
      })
      .expect(200);
    const names = borrowingPowerSchema
      .parse(res.body)
      .results.map((r) => r.lenderName);
    expect(names).toContain('Lender A');
    expect(names).not.toContain(name);
  });

  it('replaces the rules and moves updatedAt', async () => {
    const added = adminLenderSchema.parse(
      (await create(rules('edited')).expect(201)).body
    );

    const res = await update(added.id, {
      ...rules('edited'),
      interestRatePct: 5.55,
      maxDti: 6.5,
    }).expect(200);
    const edited = adminLenderSchema.parse(res.body);

    expect(edited).toMatchObject({ interestRatePct: 5.55, maxDti: 6.5 });
    expect(new Date(edited.updatedAt) > new Date(added.updatedAt)).toBe(true);
  });

  it('does not move updatedAt when nothing changed', async () => {
    // Saved scenarios go out of date when a lender's updatedAt moves.
    const added = adminLenderSchema.parse(
      (await create(rules('same')).expect(201)).body
    );
    const res = await update(added.id, rules('same')).expect(200);
    expect(adminLenderSchema.parse(res.body).updatedAt).toBe(added.updatedAt);
  });

  it('refuses a name that is already used', async () => {
    const taken = await create({ ...rules('x'), name: 'Lender A' }).expect(409);
    expect(taken.body.message).toContain('Lender A');

    const added = adminLenderSchema.parse(
      (await create(rules('rename')).expect(201)).body
    );
    await update(added.id, { ...rules('rename'), name: 'Lender B' }).expect(
      409
    );
  });

  it('refuses invalid rules, naming the field', async () => {
    const res = await create({ ...rules('bad'), interestRatePct: 0 }).expect(
      400
    );
    expect(res.body.errors).toEqual([
      { field: 'interestRatePct', message: 'Interest rate must be above 0%' },
    ]);

    const { maxDti: _maxDti, ...missing } = rules('bad');
    await create(missing).expect(400);
  });

  it('answers 404 for a lender that does not exist', async () => {
    await update('no-such-lender', rules('missing')).expect(404);
  });
});
