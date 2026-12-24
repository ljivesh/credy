import { Module } from '@nestjs/common';
import { CalculatorModule } from '../calculator/calculator.module.js';
// ConfigService must be a real import, not `import type`: it is an
// injection token at runtime.
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import { PromptsModule } from '../prompts/prompts.module.js';
import { TracesModule } from '../traces/traces.module.js';
import { ChatController } from './chat.controller.js';
import { ChatService } from './chat.service.js';
import { ConversationsController } from './conversations.controller.js';
import { ConversationsService } from './conversations.service.js';
import { LLM, type Llm, OpenAiLlm } from './llm.js';
import { ChatTools } from './tools.js';
import { UsageService } from './usage.service.js';

@Module({
  // CalculatorService: the assistant's calculator tool runs it.
  // PromptsService: which version of the instructions is live.
  // TracesService: every reply is recorded as a trace.
  imports: [CalculatorModule, PromptsModule, TracesModule],
  controllers: [ChatController, ConversationsController],
  providers: [
    ChatService,
    ChatTools,
    ConversationsService,
    UsageService,
    {
      provide: LLM,
      inject: [ConfigService],
      // null when the key or model is missing; the endpoint then answers 503.
      useFactory: (config: ConfigService<Env, true>): Llm | null => {
        const apiKey = config.get('LLM_API_KEY', { infer: true });
        const model = config.get('LLM_MODEL', { infer: true });
        if (!apiKey || !model) return null;
        return new OpenAiLlm({
          apiKey,
          model,
          baseURL: config.get('LLM_BASE_URL', { infer: true }),
        });
      },
    },
  ],
})
export class ChatModule {}
