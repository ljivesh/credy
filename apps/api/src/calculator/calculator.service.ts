// PrismaClient must be a real import, not `import type`: NestJS reads the
// constructor's parameter types at runtime to inject dependencies.
import { PrismaClient, toLender } from '@credy/db';
import type { BorrowingPower, ClientInputs } from '@credy/schemas';
import { Injectable } from '@nestjs/common';
import { compareLenders } from './calculator.js';

/**
 * Runs the calculator against the lenders stored in the database. The
 * maths itself is in calculator.ts; this class only fetches the rules.
 */
@Injectable()
export class CalculatorService {
  constructor(private readonly db: PrismaClient) {}

  /** How much every active lender will lend this client. Inputs must be validated. */
  async calculate(inputs: ClientInputs): Promise<BorrowingPower> {
    const rows = await this.db.lender.findMany({ where: { active: true } });
    return compareLenders(inputs, rows.map(toLender));
  }
}
