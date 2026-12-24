import { Module } from '@nestjs/common';
import { TracesController } from './traces.controller.js';
import { TracesService } from './traces.service.js';

@Module({
  controllers: [TracesController],
  providers: [TracesService],
  // For the chat module, which records a trace for every reply.
  exports: [TracesService],
})
export class TracesModule {}
