import { Module } from '@nestjs/common';
import { LendersController } from './lenders.controller.js';

@Module({
  controllers: [LendersController],
})
export class LendersModule {}
