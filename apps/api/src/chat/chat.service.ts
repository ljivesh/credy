import type { ChatEvent, ChatRequest } from '@credy/schemas';
import { Inject, Injectable } from '@nestjs/common';
import { LLM, type Llm, type LlmMessage, type LlmToolCall } from './llm.js';
import { buildSystemPrompt } from './system-prompt.js';
// ChatTools must be a real import, not `import type`: NestJS injects it.
import { ChatTools } from './tools.js';

/**
 * How many times the model may be called for one reply. Each round is one
 * model turn; a turn that asks for tools is followed by another. Normal
 * questions need 2 (call the calculator, then answer) and comparisons 2-3.
 * The cap stops a model that keeps calling tools without ever answering.
 */
export const MAX_ROUNDS = 6;

@Injectable()
export class ChatService {
  constructor(
    @Inject(LLM) private readonly llm: Llm | null,
    private readonly tools: ChatTools
  ) {}

  /** False when no model is configured (no LLM_API_KEY / LLM_MODEL). */
  get isConfigured(): boolean {
    return this.llm !== null;
  }

  /**
   * The assistant's reply, as the events to send to the browser.
   *
   * This is the agent loop: ask the model; if it asks for tools, run them,
   * add their answers to the conversation and ask again; stop when it
   * answers without asking for a tool.
   */
  async *reply(
    { messages, client }: ChatRequest,
    signal: AbortSignal
  ): AsyncGenerator<ChatEvent> {
    if (!this.llm) throw new Error('No language model is configured');

    const system = buildSystemPrompt(client);
    // Grows during the loop with the model's tool calls and their results.
    const conversation: LlmMessage[] = [...messages];

    for (let round = 0; round < MAX_ROUNDS; round++) {
      let text = '';
      const calls: LlmToolCall[] = [];

      for await (const chunk of this.llm.streamTurn({
        system,
        messages: conversation,
        tools: this.tools.definitions,
        signal,
      })) {
        if (chunk.type === 'text') {
          text += chunk.text;
          yield { type: 'delta', text: chunk.text };
        } else {
          calls.push(chunk.call);
        }
      }

      // No tools asked for: that text was the answer.
      if (calls.length === 0) return;

      // Anything it wrote before asking ("Let me check...") is followed by
      // the real answer; keep the two apart on screen.
      if (text) yield { type: 'delta', text: '\n\n' };

      // The model must see its own request before the results.
      conversation.push({ role: 'assistant', content: text, toolCalls: calls });

      for (const call of calls) {
        // The browser is only told about tools it knows how to label.
        const known = this.tools.isTool(call.name) ? call.name : null;
        if (known) {
          yield { type: 'tool', id: call.id, name: known, status: 'started' };
        }

        const outcome = await this.tools.run(call.name, call.arguments);
        conversation.push({
          role: 'tool',
          toolCallId: call.id,
          content: outcome.content,
        });

        if (known) {
          yield {
            type: 'tool',
            id: call.id,
            name: known,
            status: outcome.ok ? 'finished' : 'failed',
          };
        }
      }
    }

    throw new Error(`No answer after ${MAX_ROUNDS} rounds of tool calls`);
  }
}
