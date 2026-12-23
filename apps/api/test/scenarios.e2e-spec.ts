import { PrismaClient, seedLenders } from '@credy/db';
import { type Scenario, scenarioSchema } from '@credy/schemas';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { createTestUser } from './helpers.js';

// Case 2 from the brief.
const couple = {
  applicantType: 'couple',
  dependants: 2,
  netMonthlyIncome: 12800,
  grossAnnualIncome: 160000,
  rentalMonthlyIncome: 2400,
  declaredMonthlyExpenses: 4500,
  existingMonthlyRepayments: 650,
  existingLoanBalances: 25000,
  creditCardLimits: 15000,
  loanTermYears: 30,
};

type TestUser = Awaited<ReturnType<typeof createTestUser>>;

// Boots the whole app against the real database. Two users, to prove that
// one cannot reach the other's scenarios.
describe('scenarios (e2e)', () => {
  let app: INestApplication<App>;
  let db: PrismaClient;
  let alice: TestUser;
  let bob: TestUser;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    db = moduleRef.get(PrismaClient);
    await seedLenders(db);
    app = moduleRef.createNestApplication();
    await app.init();
    alice = await createTestUser(app);
    bob = await createTestUser(app);
  });

  afterAll(async () => {
    // Deleting a user deletes their scenarios (ON DELETE CASCADE).
    await alice.remove();
    await bob.remove();
    await app.close();
  });

  const as = (user: TestUser) => ({
    get: (path: string) =>
      request(app.getHttpServer()).get(path).set('Cookie', user.cookie),
    post: (path: string, body?: object) =>
      request(app.getHttpServer())
        .post(path)
        .set('Cookie', user.cookie)
        .send(body),
    patch: (path: string, body: object) =>
      request(app.getHttpServer())
        .patch(path)
        .set('Cookie', user.cookie)
        .send(body),
    put: (path: string, body: object) =>
      request(app.getHttpServer())
        .put(path)
        .set('Cookie', user.cookie)
        .send(body),
    delete: (path: string) =>
      request(app.getHttpServer()).delete(path).set('Cookie', user.cookie),
  });

  const save = async (user: TestUser, name: string): Promise<Scenario> => {
    const res = await as(user)
      .post('/scenarios', { name, inputs: couple })
      .expect(201);
    return scenarioSchema.parse(res.body);
  };

  const lenderA = (scenario: Scenario) =>
    scenario.result.results.find((r) => r.lenderName === 'Lender A');

  it('refuses signed-out callers', async () => {
    const server = app.getHttpServer();
    await request(server).get('/scenarios').expect(401);
    await request(server).post('/scenarios').send({}).expect(401);
    await request(server).delete('/scenarios/anything').expect(401);
  });

  it('saves a scenario with a result worked out by the API', async () => {
    const before = Date.now();
    const scenario = await save(alice, '  Smith family  ');

    expect(scenario.id).toMatch(/^[A-Za-z0-9_-]{21}$/);
    expect(scenario.name).toBe('Smith family');
    expect(scenario.inputs).toEqual(couple);
    expect(lenderA(scenario)?.maxBorrowing).toBe(935000);
    expect(scenario.lendersChanged).toBe(false);
    expect(Date.parse(scenario.calculatedAt)).toBeGreaterThanOrEqual(before);
  });

  it('ignores a result sent by the browser', async () => {
    const res = await as(alice)
      .post('/scenarios', {
        name: 'Tampered',
        inputs: couple,
        result: { results: [], bestLenderIds: ['made-up'] },
      })
      .expect(201);

    expect(lenderA(scenarioSchema.parse(res.body))?.maxBorrowing).toBe(935000);
  });

  it('rejects a bad name or bad inputs with 400', async () => {
    const noName = await as(alice)
      .post('/scenarios', { name: '   ', inputs: couple })
      .expect(400);
    expect(noName.body.errors).toContainEqual({
      field: 'name',
      message: 'Name is required',
    });

    await as(alice)
      .post('/scenarios', { name: 'x'.repeat(81), inputs: couple })
      .expect(400);

    const badInput = await as(alice)
      .post('/scenarios', {
        name: 'Bad',
        inputs: { ...couple, netMonthlyIncome: -5 },
      })
      .expect(400);
    expect(badInput.body.errors).toContainEqual({
      field: 'inputs.netMonthlyIncome',
      message: 'Net monthly income cannot be negative',
    });
  });

  it('lists only the caller’s scenarios, most recently calculated first', async () => {
    const first = await save(bob, 'Bob first');
    const second = await save(bob, 'Bob second');
    // Renaming the older one must not move it to the top.
    await as(bob).patch(`/scenarios/${first.id}`, { name: 'Bob 1' }).expect(200);

    const res = await as(bob).get('/scenarios').expect(200);
    const list = scenarioSchema.array().parse(res.body);

    expect(list.map((s) => s.id)).toEqual([second.id, first.id]);
  });

  it('opens a saved scenario', async () => {
    const saved = await save(alice, 'To reopen');
    const res = await as(alice).get(`/scenarios/${saved.id}`).expect(200);
    expect(scenarioSchema.parse(res.body)).toEqual(saved);
  });

  it('hides another user’s scenario behind 404 on every route', async () => {
    const hers = await save(alice, 'Private');
    const path = `/scenarios/${hers.id}`;

    await as(bob).get(path).expect(404);
    await as(bob).put(path, { name: 'Mine now', inputs: couple }).expect(404);
    await as(bob).patch(path, { name: 'Mine now' }).expect(404);
    await as(bob).post(`${path}/recalculate`).expect(404);
    await as(bob).delete(path).expect(404);

    // Untouched.
    const res = await as(alice).get(path).expect(200);
    expect(res.body.name).toBe('Private');
  });

  it('updates the name and inputs and recalculates', async () => {
    const saved = await save(alice, 'Before');
    const res = await as(alice)
      .put(`/scenarios/${saved.id}`, {
        name: 'After',
        inputs: { ...couple, applicantType: 'single', dependants: 0 },
      })
      .expect(200);
    const updated = scenarioSchema.parse(res.body);

    expect(updated.id).toBe(saved.id);
    expect(updated.name).toBe('After');
    expect(updated.inputs.applicantType).toBe('single');
    expect(updated.createdAt).toBe(saved.createdAt);
    expect(Date.parse(updated.calculatedAt)).toBeGreaterThanOrEqual(
      Date.parse(saved.calculatedAt)
    );
  });

  it('flags a result older than the lender rules, until recalculated', async () => {
    const saved = await save(alice, 'Old result');
    const path = `/scenarios/${saved.id}`;

    // Pretend it was calculated long before the lenders were last edited,
    // with a result that today's rules would not give.
    const stale = structuredClone(saved.result);
    stale.results[0].maxBorrowing = 1000;
    await db.scenario.update({
      where: { id: saved.id },
      data: { calculatedAt: new Date('2000-01-01'), result: stale },
    });

    // Still shows what was saved, but says the rules have moved on.
    const old = scenarioSchema.parse((await as(alice).get(path)).body);
    expect(old.lendersChanged).toBe(true);
    expect(old.result.results[0].maxBorrowing).toBe(1000);

    const res = await as(alice).post(`${path}/recalculate`).expect(200);
    const fresh = scenarioSchema.parse(res.body);
    expect(fresh.lendersChanged).toBe(false);
    expect(fresh.name).toBe('Old result');
    expect(fresh.inputs).toEqual(couple);
    expect(lenderA(fresh)?.maxBorrowing).toBe(935000);
  });

  it('renames without recalculating the stored result', async () => {
    const saved = await save(alice, 'Old name');
    const path = `/scenarios/${saved.id}`;

    // An old result that today's rules would not give.
    const stale = structuredClone(saved.result);
    stale.results[0].maxBorrowing = 1000;
    const calculatedAt = new Date('2000-01-01');
    await db.scenario.update({
      where: { id: saved.id },
      data: { calculatedAt, result: stale },
    });

    const res = await as(alice)
      .patch(path, { name: '  New name  ' })
      .expect(200);
    const renamed = scenarioSchema.parse(res.body);

    expect(renamed.name).toBe('New name');
    expect(renamed.result.results[0].maxBorrowing).toBe(1000);
    expect(renamed.calculatedAt).toBe(calculatedAt.toISOString());
    expect(renamed.lendersChanged).toBe(true);

    await as(alice).patch(path, { name: ' ' }).expect(400);
  });

  it('deletes a scenario', async () => {
    const saved = await save(alice, 'To delete');
    const path = `/scenarios/${saved.id}`;

    await as(alice).delete(path).expect(204);
    await as(alice).get(path).expect(404);
    await as(alice).delete(path).expect(404);
  });

  it('answers 404 for an id that does not exist', async () => {
    await as(alice).get('/scenarios/does-not-exist').expect(404);
  });
});
