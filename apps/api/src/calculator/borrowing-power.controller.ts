import {
  type BorrowingPower,
  type ClientInputs,
  clientInputsSchema,
} from '@credy/schemas';
import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
// CalculatorService must be a real import, not `import type`: NestJS injects it.
import { CalculatorService } from './calculator.service.js';

@Controller('borrowing-power')
export class BorrowingPowerController {
  constructor(private readonly calculator: CalculatorService) {}

  /**
   * How much each lender will lend the client in the request body.
   * 200, not POST's default 201: nothing is created.
   */
  @Post()
  @HttpCode(200)
  calculate(
    @Body(new ZodValidationPipe(clientInputsSchema)) inputs: ClientInputs
  ): Promise<BorrowingPower> {
    return this.calculator.calculate(inputs);
  }
}
