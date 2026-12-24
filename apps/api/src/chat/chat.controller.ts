import {
  type ChatEvent,
  type ChatRequest,
  chatRequestSchema,
} from '@credy/schemas';
import {
  Body,
  Controller,
  Logger,
  Post,
  Res,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { Response } from 'express';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import type { AuthUser } from '../auth/auth.js';
import { CurrentUser } from '../auth/decorators.js';
// ChatService, ConversationsService and UsageService must be real imports, not
// `import type`: NestJS injects them.
import { ChatService } from './chat.service.js';
import { ConversationsService } from './conversations.service.js';
import { UsageService } from './usage.service.js';

@Controller('chat')
export class ChatController {
  private readonly logger = new Logger(ChatController.name);

  constructor(
    private readonly chat: ChatService,
    private readonly conversations: ConversationsService,
    private readonly usage: UsageService
  ) {}

  /**
   * The assistant's reply to a conversation, streamed as server-sent events:
   * `data: {"type":"delta","text":"..."}` as the model writes and
   * `data: {"type":"tool",...}` as it uses a tool, then one
   * `data: {"type":"done"}` or `data: {"type":"error","message":"..."}`.
   *
   * The first event is always `{"type":"conversation","id":...}`: send that
   * id back as `conversationId` to continue the same conversation.
   *
   * Problems found before the stream starts (not signed in, bad body, an
   * unknown conversation, no model configured, today's message allowance
   * used up) are ordinary JSON error responses.
   */
  @Post()
  async reply(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(chatRequestSchema)) body: ChatRequest,
    // @Res() hands the response to this method: we write to it ourselves.
    @Res() res: Response
  ): Promise<void> {
    if (!this.chat.isConfigured) {
      throw new ServiceUnavailableException('The assistant is not set up');
    }

    // A 429 once today's allowance is gone, before anything is stored.
    await this.usage.take(user.id);

    // Stores the question. A conversation that is not the caller's is a
    // 404 here, before any streaming starts.
    const conversation = await this.conversations.begin(user.id, body);

    res.status(200).set({
      'Content-Type': 'text/event-stream',
      // Proxies must pass each event on at once, not collect or compress them.
      'Cache-Control': 'no-cache, no-transform',
      'X-Accel-Buffering': 'no',
    });
    res.flushHeaders();

    // If the browser leaves (tab closed, Stop pressed), stop asking the model.
    const abort = new AbortController();
    res.on('close', () => abort.abort());

    const send = (event: ChatEvent) =>
      res.write(`data: ${JSON.stringify(event)}\n\n`);

    try {
      send({
        type: 'conversation',
        id: conversation.id,
        title: conversation.title,
      });
      for await (const event of this.chat.reply(
        conversation,
        body.client,
        abort.signal
      )) {
        send(event);
      }
      send({ type: 'done' });
    } catch (error) {
      // An abort is the browser leaving, not a failure.
      if (!abort.signal.aborted) {
        this.logger.error('The reply failed', error);
        // The details stay in the log, and never include the API key
        // (see safeLlmError). The browser gets a plain message.
        send({
          type: 'error',
          message: 'The assistant could not answer. Try again.',
        });
      }
    } finally {
      res.end();
    }
  }
}
