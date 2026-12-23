// PrismaClient must be a real import, not `import type`: NestJS reads the
// constructor's parameter types at runtime to inject dependencies.
import { PrismaClient, toLender } from '@credy/db';
import type { Lender } from '@credy/schemas';
import { Controller, Get } from '@nestjs/common';

@Controller('lenders')
export class LendersController {
  constructor(private readonly db: PrismaClient) {}

  /** Every lender and its rules, sorted by name. Public: no secrets here. */
  @Get()
  async list(): Promise<Lender[]> {
    const rows = await this.db.lender.findMany({ orderBy: { name: 'asc' } });
    return rows.map(toLender);
  }
}
