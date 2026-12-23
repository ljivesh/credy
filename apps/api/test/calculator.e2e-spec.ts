import { PrismaClient, seedLenders } from '@credy/db';
import { borrowingPowerSchema, type ClientInputs } from '@credy/schemas';
import { Test, type TestingModule } from '@nestjs/testing';
import { AppModule } from '../src/app.module.js';
import { CalculatorService } from '../src/calculator/calculator.service.js';

// Case 2 from the brief.
const couple: ClientInputs = {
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

// Uses the real database, to prove the seeded rules (stored as Decimal)
// give the brief's numbers end to end.
describe('CalculatorService (e2e)', () => {
  let moduleRef: TestingModule;
  let service: CalculatorService;

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    // Make sure the three seed lenders exist.
    await seedLenders(moduleRef.get(PrismaClient));
    service = moduleRef.get(CalculatorService);
  });

  afterAll(async () => {
    await moduleRef.close();
  });

  it('gives the reference results from the lenders in the database', async () => {
    const { results } = await service.calculate(couple);
    const byName = new Map(results.map((r) => [r.lenderName, r]));

    expect(byName.get('Lender A')).toMatchObject({
      maxBorrowing: 935000,
      limitApplied: 'dti',
      monthlyRepayment: 5660.01,
    });
    expect(byName.get('Lender B')).toMatchObject({
      maxBorrowing: 926000,
      limitApplied: 'servicing',
      monthlyRepayment: 5486.52,
    });
    expect(byName.get('Lender C')).toMatchObject({
      maxBorrowing: 935000,
      limitApplied: 'dti',
      monthlyRepayment: 5781.3,
    });
  });

  it('returns the shape the web app expects', async () => {
    const result = await service.calculate(couple);
    expect(borrowingPowerSchema.safeParse(result).success).toBe(true);
  });
});
