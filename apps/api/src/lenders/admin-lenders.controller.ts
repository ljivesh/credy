import {
  type AdminLender,
  type SaveLender,
  saveLenderSchema,
} from '@credy/schemas';
import { Body, Controller, Get, Param, Post, Put } from '@nestjs/common';
import { AdminOnly } from '../auth/decorators.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
// LendersService must be a real import, not `import type`: NestJS injects it.
import { LendersService } from './lenders.service.js';

/**
 * Lender rules, for admins: read every lender, add one, or replace one's
 * rules. There is no delete: a lender is switched off with `active: false`.
 */
@AdminOnly()
@Controller('admin/lenders')
export class AdminLendersController {
  constructor(private readonly lenders: LendersService) {}

  /** Every lender, inactive ones too, sorted by name. */
  @Get()
  list(): Promise<AdminLender[]> {
    return this.lenders.listAll();
  }

  @Post()
  create(
    @Body(new ZodValidationPipe(saveLenderSchema)) body: SaveLender
  ): Promise<AdminLender> {
    return this.lenders.create(body);
  }

  @Put(':id')
  update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(saveLenderSchema)) body: SaveLender
  ): Promise<AdminLender> {
    return this.lenders.update(id, body);
  }
}
