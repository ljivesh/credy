import type { Lender } from '@credy/schemas';
import { Controller, Get } from '@nestjs/common';
// LendersService must be a real import, not `import type`: NestJS injects it.
import { LendersService } from './lenders.service.js';

@Controller('lenders')
export class LendersController {
  constructor(private readonly lenders: LendersService) {}

  /** The lenders in use and their rules, sorted by name. */
  @Get()
  list(): Promise<Lender[]> {
    return this.lenders.listActive();
  }
}
