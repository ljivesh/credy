import { Module } from '@nestjs/common';
import { PromptsController } from './prompts.controller.js';
import { PromptsService } from './prompts.service.js';

@Module({
  controllers: [PromptsController],
  providers: [PromptsService],
  // For the chat module, which asks for the live prompt before each reply.
  exports: [PromptsService],
})
export class PromptsModule {}
