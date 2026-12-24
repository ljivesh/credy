import {
  createPromptVersionSchema,
  type PromptVersion,
  type SetLivePrompt,
  setLivePromptSchema,
} from '@credy/schemas';
import { Body, Controller, Get, Post, Put } from '@nestjs/common';
import type { z } from 'zod';
import type { AuthUser } from '../auth/auth.js';
import { AdminOnly, CurrentUser } from '../auth/decorators.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
// PromptsService must be a real import, not `import type`: NestJS injects it.
import { PromptsService } from './prompts.service.js';

/**
 * The assistant's instructions, for admins: read every version, save a
 * new one, and choose which is live. Each answers with the full list.
 */
@AdminOnly()
@Controller('admin/prompt')
export class PromptsController {
  constructor(private readonly prompts: PromptsService) {}

  /** Newest first, ending with the built-in prompt (version 0). */
  @Get()
  list(): Promise<PromptVersion[]> {
    return this.prompts.list();
  }

  /** Saves a new version; `makeLive` also switches the assistant to it. */
  @Post('versions')
  create(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(createPromptVersionSchema))
    body: z.output<typeof createPromptVersionSchema>
  ): Promise<PromptVersion[]> {
    return this.prompts.create(user.id, body);
  }

  /** Switches the assistant to a version; 0 is the built-in prompt. */
  @Put('live')
  setLive(
    @Body(new ZodValidationPipe(setLivePromptSchema)) body: SetLivePrompt
  ): Promise<PromptVersion[]> {
    return this.prompts.setLive(body.version);
  }
}
