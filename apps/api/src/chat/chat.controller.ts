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
// ChatService must be a real import, not `import type`: NestJS injects it.
import { ChatService } from './chat.service.js';

@Controller('chat')
export class ChatController {
  private readonly logger = new Logger(ChatController.name);

  constructor(private readonly chat: ChatService) {}

  /**
   * The assistant's reply to a conversation, streamed as server-sent events:
   * `data: {"type":"delta","text":"..."}` as the model writes, then one
   * `data: {"type":"done"}` or `data: {"type":"error","message":"..."}`.
   *
   * Problems found before the stream starts (not signed in, bad body, no
   * model configured) are ordinary JSON error responses.
   */
  @Post()
  async reply(
    @Body(new ZodValidationPipe(chatRequestSchema)) body: ChatRequest,
    // @Res() hands the response to this method: we write to it ourselves.
    @Res() res: Response
  ): Promise<void> {
    if (!this.chat.isConfigured) {
      throw new ServiceUnavailableException('The assistant is not set up');
    }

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
      for await (const text of this.chat.streamReply(
        body.messages,
        abort.signal
      )) {
        send({ type: 'delta', text });
      }
      send({ type: 'done' });
    } catch (error) {
      // An abort is the browser leaving, not a failure.
      if (!abort.signal.aborted) {
        this.logger.error('The model request failed', error);
        // The real error stays in the log; it can name the provider or key.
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
