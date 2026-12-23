import type { ClientInputs, Lender } from '@credy/schemas';
import {
  calculateForLender,
  compareLenders,
  loanForRepayment,
  monthlyRepayment,
} from './calculator.js';

// The three lenders from the brief.
const lenderA: Lender = {
  id: 'a',
  name: 'Lender A',
  interestRatePct: 6.09,
  assessmentBufferPct: 3,
  rentalIncomeSharePct: 80,
  cardCommitmentPct: 3,
  minExpensesSingle: 2500,
  minExpensesCouple: 3700,
  minExpensesPerDependant: 900,
  maxDti: 6,
};
const lenderB: Lender = {
  id: 'b',
  name: 'Lender B',
  interestRatePct: 5.89,
  assessmentBufferPct: 3,
  rentalIncomeSharePct: 75,
  cardCommitmentPct: 3.8,
  minExpensesSingle: 2700,
  minExpensesCouple: 4000,
  minExpensesPerDependant: 1000,
  maxDti: 7,
};
const lenderC: Lender = {
  id: 'c',
  name: 'Lender C',
  interestRatePct: 6.29,
  assessmentBufferPct: 2.5,
  rentalIncomeSharePct: 85,
  cardCommitmentPct: 3,
  minExpensesSingle: 2400,
  minExpensesCouple: 3500,
  minExpensesPerDependant: 800,
  maxDti: 6,
};

// The three reference clients from the brief.
const case1: ClientInputs = {
  applicantType: 'single',
  dependants: 0,
  netMonthlyIncome: 7500,
  grossAnnualIncome: 130000,
  rentalMonthlyIncome: 0,
  declaredMonthlyExpenses: 2200,
  existingMonthlyRepayments: 0,
  existingLoanBalances: 0,
  creditCardLimits: 10000,
  loanTermYears: 30,
};
const case2: ClientInputs = {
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
const case3: ClientInputs = {
  applicantType: 'single',
  dependants: 1,
  netMonthlyIncome: 4000,
  grossAnnualIncome: 65000,
  rentalMonthlyIncome: 0,
  declaredMonthlyExpenses: 3000,
  existingMonthlyRepayments: 600,
  existingLoanBalances: 20000,
  creditCardLimits: 5000,
  loanTermYears: 30,
};

describe('reference cases from the brief', () => {
  it.each([
    ['1', 'A', case1, lenderA, 579000, 'servicing', 3504.97],
    ['1', 'B', case1, lenderB, 554000, 'servicing', 3282.43],
    ['1', 'C', case1, lenderC, 607000, 'servicing', 3753.21],
    ['2', 'A', case2, lenderA, 935000, 'dti', 5660.01],
    ['2', 'B', case2, lenderB, 926000, 'servicing', 5486.52],
    ['2', 'C', case2, lenderC, 935000, 'dti', 5781.3],
    ['3', 'A', case3, lenderA, 0, 'servicing', 0],
    ['3', 'B', case3, lenderB, 0, 'servicing', 0],
    ['3', 'C', case3, lenderC, 6000, 'servicing', 37.1],
  ] as const)(
    'case %s, lender %s',
    (_case, _lender, inputs, lender, maxBorrowing, limitApplied, repayment) => {
      const result = calculateForLender(inputs, lender);

      expect(result.maxBorrowing).toBe(maxBorrowing);
      expect(result.limitApplied).toBe(limitApplied);
      expect(result.monthlyRepayment).toBe(repayment);
    }
  );

  it('case 3: lenders A and B have a negative surplus', () => {
    expect(calculateForLender(case3, lenderA).monthlySurplus).toBe(-150);
    expect(calculateForLender(case3, lenderB).monthlySurplus).toBe(-490);
  });
});

describe('the working behind a result (case 2, lender B)', () => {
  const result = calculateForLender(case2, lenderB);

  it('uses the lender minimum when it is above the declared expenses', () => {
    // Couple 4,000 + 2 dependants × 1,000 = 6,000, above the declared 4,500.
    expect(result.lenderMinimumExpenses).toBe(6000);
    expect(result.livingExpensesUsed).toBe(6000);
    expect(result.expensesBasis).toBe('lender_minimum');
  });

  it('counts a share of rent and of the card limits', () => {
    expect(result.rentalIncomeCounted).toBe(1800); // 2,400 × 75%
    expect(result.cardCommitment).toBe(570); // 15,000 × 3.8%
  });

  it('works out the surplus and both limits', () => {
    // 12,800 + 1,800 − 6,000 − 650 − 570
    expect(result.monthlySurplus).toBe(7380);
    expect(result.assessmentRatePct).toBe(8.89);
    expect(result.dtiLimit).toBe(1095000); // 160,000 × 7 − 25,000
    expect(result.servicingLimit).toBeGreaterThanOrEqual(926000);
    expect(result.servicingLimit).toBeLessThan(927000);
  });

  it('carries the lender through', () => {
    expect(result.lenderId).toBe('b');
    expect(result.lenderName).toBe('Lender B');
    expect(result.interestRatePct).toBe(5.89);
  });
});

describe('living expenses', () => {
  it('uses the declared expenses when they are above the minimum', () => {
    const result = calculateForLender(
      { ...case1, declaredMonthlyExpenses: 3000 },
      lenderA
    );
    expect(result.livingExpensesUsed).toBe(3000);
    expect(result.expensesBasis).toBe('declared');
  });

  it('calls it declared when the two are equal', () => {
    const result = calculateForLender(
      { ...case1, declaredMonthlyExpenses: 2500 },
      lenderA
    );
    expect(result.livingExpensesUsed).toBe(2500);
    expect(result.expensesBasis).toBe('declared');
  });

  it('adds the per-dependant amount for each dependant', () => {
    const single = calculateForLender({ ...case1, dependants: 3 }, lenderA);
    expect(single.lenderMinimumExpenses).toBe(2500 + 3 * 900);

    const couple = calculateForLender(
      { ...case1, applicantType: 'couple', dependants: 3 },
      lenderA
    );
    expect(couple.lenderMinimumExpenses).toBe(3700 + 3 * 900);
  });
});

describe('limits', () => {
  it('lends nothing when the surplus is exactly zero', () => {
    // 2,500 minimum + 300 card commitment = 2,800 going out.
    const result = calculateForLender(
      { ...case1, netMonthlyIncome: 2800 },
      lenderA
    );
    expect(result.monthlySurplus).toBe(0);
    expect(result.servicingLimit).toBe(0);
    expect(result.maxBorrowing).toBe(0);
    expect(result.limitApplied).toBe('servicing');
    expect(result.monthlyRepayment).toBe(0);
  });

  it('lends nothing when everything is zero', () => {
    const result = calculateForLender(
      {
        ...case1,
        netMonthlyIncome: 0,
        grossAnnualIncome: 0,
        declaredMonthlyExpenses: 0,
        creditCardLimits: 0,
      },
      lenderA
    );
    expect(result.monthlySurplus).toBe(-2500);
    expect(result.maxBorrowing).toBe(0);
    expect(result.monthlyRepayment).toBe(0);
  });

  it('applies the DTI limit when it is the lower one', () => {
    const result = calculateForLender(
      { ...case1, grossAnnualIncome: 50000 },
      lenderA
    );
    expect(result.dtiLimit).toBe(300000);
    expect(result.maxBorrowing).toBe(300000);
    expect(result.limitApplied).toBe('dti');
  });

  it('never reports a negative DTI limit', () => {
    // Existing debts (900,000) already exceed 6 × 130,000 = 780,000.
    const result = calculateForLender(
      { ...case1, existingLoanBalances: 900000 },
      lenderA
    );
    expect(result.dtiLimit).toBe(0);
    expect(result.maxBorrowing).toBe(0);
    expect(result.limitApplied).toBe('dti');
    expect(result.monthlyRepayment).toBe(0);
  });

  it('rounds the maximum down to the nearest $1,000, never up', () => {
    // DTI limit 6 × 130,000 − 1 = 779,999 with plenty of surplus.
    const result = calculateForLender(
      { ...case1, netMonthlyIncome: 50000, existingLoanBalances: 1 },
      lenderA
    );
    expect(result.dtiLimit).toBe(779999);
    expect(result.maxBorrowing).toBe(779000);
  });

  it('lends $0 when the lower limit is under $1,000', () => {
    const result = calculateForLender(
      { ...case1, grossAnnualIncome: 100, existingLoanBalances: 0 },
      lenderA
    );
    expect(result.dtiLimit).toBe(600);
    expect(result.maxBorrowing).toBe(0);
  });
});

describe('loan term', () => {
  it('lends less over a shorter term', () => {
    const thirty = calculateForLender(case1, lenderA);
    const ten = calculateForLender({ ...case1, loanTermYears: 10 }, lenderA);
    const one = calculateForLender({ ...case1, loanTermYears: 1 }, lenderA);

    expect(ten.maxBorrowing).toBeLessThan(thirty.maxBorrowing);
    expect(one.maxBorrowing).toBeLessThan(ten.maxBorrowing);
    expect(one.maxBorrowing).toBeGreaterThan(0);
  });

  it('keeps the repayment within the surplus at the lower actual rate', () => {
    for (const lender of [lenderA, lenderB, lenderC]) {
      for (const loanTermYears of [1, 10, 25, 30, 40]) {
        const result = calculateForLender({ ...case1, loanTermYears }, lender);
        expect(result.monthlyRepayment).toBeLessThanOrEqual(
          result.monthlySurplus
        );
      }
    }
  });
});

describe('very large amounts', () => {
  it('stays finite at the largest inputs the form accepts', () => {
    const result = calculateForLender(
      {
        ...case1,
        netMonthlyIncome: 100_000_000,
        grossAnnualIncome: 100_000_000,
        loanTermYears: 40,
      },
      lenderA
    );
    expect(Number.isFinite(result.maxBorrowing)).toBe(true);
    expect(result.maxBorrowing).toBe(600_000_000); // DTI: 6 × 100,000,000
    expect(result.maxBorrowing % 1000).toBe(0);
  });
});

describe('repayment formulas', () => {
  it('matches a hand-checked repayment', () => {
    // $579,000 at 6.09% over 30 years, from reference case 1.
    expect(monthlyRepayment(579000, 6.09, 30)).toBeCloseTo(3504.97, 2);
  });

  it('are the reverse of each other', () => {
    const repayment = monthlyRepayment(500000, 7.5, 25);
    expect(loanForRepayment(repayment, 7.5, 25)).toBeCloseTo(500000, 6);
  });

  it('handle a 0% rate without dividing by zero', () => {
    expect(monthlyRepayment(120000, 0, 10)).toBe(1000);
    expect(loanForRepayment(1000, 0, 10)).toBe(120000);
  });

  it('give 0 for a $0 loan', () => {
    expect(monthlyRepayment(0, 6.09, 30)).toBe(0);
  });
});

describe('compareLenders', () => {
  const lenders = [lenderA, lenderB, lenderC];

  it('puts the lender offering the most first (case 1)', () => {
    const { results, bestLenderIds } = compareLenders(case1, lenders);

    expect(results.map((r) => r.lenderName)).toEqual([
      'Lender C', // 607,000
      'Lender A', // 579,000
      'Lender B', // 554,000
    ]);
    expect(bestLenderIds).toEqual(['c']);
  });

  it('breaks a tie on the amount by the lower interest rate (case 2)', () => {
    const { results, bestLenderIds } = compareLenders(case2, lenders);

    // A and C both offer 935,000; A's rate is lower, so it alone is best.
    expect(results.map((r) => r.lenderName)).toEqual([
      'Lender A',
      'Lender C',
      'Lender B',
    ]);
    expect(bestLenderIds).toEqual(['a']);
  });

  it('names several best lenders only when amount and rate both tie', () => {
    const twin = { ...lenders[0], id: 'a2', name: 'Lender A2' };
    const { results, bestLenderIds } = compareLenders(case2, [
      ...lenders,
      twin,
    ]);

    expect(results.map((r) => r.lenderId)).toEqual(['a', 'a2', 'c', 'b']);
    expect(bestLenderIds).toEqual(['a', 'a2']);
  });

  it('still ranks when some lenders offer nothing (case 3)', () => {
    const { results, bestLenderIds } = compareLenders(case3, lenders);

    expect(results.map((r) => r.maxBorrowing)).toEqual([6000, 0, 0]);
    expect(bestLenderIds).toEqual(['c']);
  });

  it('has no best lender when nobody will lend', () => {
    const broke = { ...case3, netMonthlyIncome: 0 };
    const { results, bestLenderIds } = compareLenders(broke, lenders);

    expect(results).toHaveLength(3);
    expect(bestLenderIds).toEqual([]);
  });

  it('gives an empty comparison when there are no lenders', () => {
    expect(compareLenders(case1, [])).toEqual({
      results: [],
      bestLenderIds: [],
    });
  });

  it('does not depend on the order the lenders arrive in', () => {
    expect(compareLenders(case2, [lenderC, lenderB, lenderA])).toEqual(
      compareLenders(case2, lenders)
    );
  });
});
