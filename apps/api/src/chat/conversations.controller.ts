import type { Conversation, ConversationSummary } from '@credy/schemas';
import {
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Query,
} from '@nestjs/common';
import type { AuthUser } from '../auth/auth.js';
import { CurrentUser } from '../auth/decorators.js';
// ConversationsService must be a real import, not `import type`: NestJS
// injects it.
import { ConversationsService } from './conversations.service.js';

/** The signed-in user's chat history. Nobody sees anyone else's. */
@Controller('conversations')
export class ConversationsController {
  constructor(private readonly conversations: ConversationsService) {}

  /** Most recent first. `?scenarioId=` narrows it to one scenario's chats. */
  @Get()
  list(
    @CurrentUser() user: AuthUser,
    @Query('scenarioId') scenarioId?: string
  ): Promise<ConversationSummary[]> {
    return this.conversations.list(user.id, scenarioId || undefined);
  }

  @Get(':id')
  get(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string
  ): Promise<Conversation> {
    return this.conversations.get(user.id, id);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string
  ): Promise<void> {
    return this.conversations.remove(user.id, id);
  }
}
