import { PrismaClient, seedLenders } from '@credy/db';
import { borrowingPowerSchema } from '@credy/schemas';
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

// Boots the whole app against the real database.
describe('POST /borrowing-power (e2e)', () => {
  let app: INestApplication<App>;
  let user: Awaited<ReturnType<typeof createTestUser>>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    await seedLenders(moduleRef.get(PrismaClient));
    app = moduleRef.createNestApplication();
    await app.init();
    user = await createTestUser(app);
  });

  afterAll(async () => {
    await user.remove();
    await app.close();
  });

  const post = (body: unknown) =>
    request(app.getHttpServer())
      .post('/borrowing-power')
      .set('Cookie', user.cookie)
      .send(body as object);

  /** The seeded lenders' rows, keyed "Lender A" etc. Ignores other lenders. */
  const byName = (body: unknown) =>
    new Map(
      borrowingPowerSchema.parse(body).results.map((r) => [r.lenderName, r])
    );

  it('refuses a signed-out caller', async () => {
    await request(app.getHttpServer())
      .post('/borrowing-power')
      .send(couple)
      .expect(401);
  });

  it('returns the reference results for case 2', async () => {
    const res = await post(couple).expect(200);
    const results = byName(res.body);

    expect(results.get('Lender A')).toMatchObject({
      maxBorrowing: 935000,
      limitApplied: 'dti',
      monthlyRepayment: 5660.01,
    });
    expect(results.get('Lender B')).toMatchObject({
      maxBorrowing: 926000,
      limitApplied: 'servicing',
      monthlyRepayment: 5486.52,
      monthlySurplus: 7380,
      livingExpensesUsed: 6000,
      expensesBasis: 'lender_minimum',
    });
    expect(results.get('Lender C')).toMatchObject({
      maxBorrowing: 935000,
      limitApplied: 'dti',
      monthlyRepayment: 5781.3,
    });
  });

  it('defaults the loan term to 30 years', async () => {
    const { loanTermYears: _term, ...withoutTerm } = couple;
    const res = await post(withoutTerm).expect(200);
    expect(byName(res.body).get('Lender A')?.maxBorrowing).toBe(935000);
  });

  it('ignores fields it does not know', async () => {
    const res = await post({ ...couple, maxBorrowing: 1, isAdmin: true });
    expect(res.status).toBe(200);
    expect(byName(res.body).get('Lender A')?.maxBorrowing).toBe(935000);
  });

  describe('bad input gets a 400 naming the field', () => {
    it.each([
      [{ netMonthlyIncome: -1 }, 'netMonthlyIncome', 'Net monthly income cannot be negative'],
      [{ netMonthlyIncome: '12800' }, 'netMonthlyIncome', 'Net monthly income must be a number'],
      [{ netMonthlyIncome: null }, 'netMonthlyIncome', 'Net monthly income must be a number'],
      [{ dependants: 1.5 }, 'dependants', 'Number of dependants must be a whole number'],
      [{ applicantType: 'family' }, 'applicantType', 'Applicant type must be single or couple'],
      [{ loanTermYears: 0 }, 'loanTermYears', 'Loan term must be at least 1 year'],
      [{ loanTermYears: 100 }, 'loanTermYears', 'Loan term cannot be more than 40 years'],
      [{ creditCardLimits: 1e15 }, 'creditCardLimits', 'Credit card limits is too large'],
    ])('%o', async (change, field, message) => {
      const res = await post({ ...couple, ...change }).expect(400);

      expect(res.body.message).toBe('Validation failed');
      expect(res.body.errors).toContainEqual({ field, message });
    });

    it('lists every missing field for an empty body', async () => {
      const res = await post({}).expect(400);
      const fields = res.body.errors.map((e: { field: string }) => e.field);

      // Everything except the loan term, which has a default.
      expect(fields).toHaveLength(9);
      expect(res.body.errors).toContainEqual({
        field: 'grossAnnualIncome',
        message: 'Gross annual income is required',
      });
    });

    it('rejects a body that is not an object', async () => {
      await post([1, 2, 3]).expect(400);
    });

    it('rejects malformed JSON', async () => {
      await request(app.getHttpServer())
        .post('/borrowing-power')
        .set('Cookie', user.cookie)
        .set('Content-Type', 'application/json')
        .send('{"netMonthlyIncome": ')
        .expect(400);
    });
  });
});
