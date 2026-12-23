import { Module } from '@nestjs/common';
import { CalculatorService } from './calculator.service.js';

@Module({
  providers: [CalculatorService],
  // Exported so other modules (the REST endpoint, the AI assistant) can use it.
  exports: [CalculatorService],
})
export class CalculatorModule {}
