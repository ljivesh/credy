import { Module } from '@nestjs/common';
import { BorrowingPowerController } from './borrowing-power.controller.js';
import { CalculatorService } from './calculator.service.js';

@Module({
  controllers: [BorrowingPowerController],
  providers: [CalculatorService],
  // Exported so other modules (the AI assistant) can use the same calculator.
  exports: [CalculatorService],
})
export class CalculatorModule {}
