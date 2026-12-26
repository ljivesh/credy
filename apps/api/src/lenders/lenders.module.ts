import { Module } from '@nestjs/common';
import { AdminLendersController } from './admin-lenders.controller.js';
import { LendersController } from './lenders.controller.js';
import { LendersService } from './lenders.service.js';

@Module({
  controllers: [LendersController, AdminLendersController],
  providers: [LendersService],
})
export class LendersModule {}
