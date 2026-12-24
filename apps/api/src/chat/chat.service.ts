import type { ChatEvent, ClientInputs, ToolUse } from '@credy/schemas';
import { Inject, Injectable } from '@nestjs/common';
// ConversationsService must be a real import, not `import type`: NestJS
// injects it.
import {
  ConversationsService,
  type OpenConversation,
  type ToolCallRecord,
} from './conversations.service.js';
import { LLM, type Llm, type LlmMessage, type LlmToolCall } from './llm.js';
// PromptsService must be a real import, not `import type`: NestJS injects it.
import { PromptsService } from '../prompts/prompts.service.js';
import { TraceRecorder, type TokenUsage } from '../traces/trace-recorder.js';
// TracesService must be a real import, not `import type`: NestJS injects it.
import { TracesService } from '../traces/traces.service.js';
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

/** The JSON value of `text`, or `text` itself if it is not JSON. */
function parsedOrRaw(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

@Injectable()
export class ChatService {
  constructor(
    @Inject(LLM) private readonly llm: Llm | null,
    private readonly tools: ChatTools,
    private readonly conversations: ConversationsService,
    private readonly traces: TracesService,
    private readonly prompts: PromptsService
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
   *
   * Whatever was written is stored when the reply ends, however it ends:
   * finished, failed half way, or stopped by the broker. So is a trace of
   * it: every model call and tool run, for the admin's trace pages.
   */
  async *reply(
    conversation: OpenConversation,
    client: ClientInputs | undefined,
    signal: AbortSignal
  ): AsyncGenerator<ChatEvent> {
    // What the broker saw, to store at the end.
    let shown = '';
    const used = new Map<string, ToolUse>();
    // Every tool call with its arguments and result, for the logs.
    const record: ToolCallRecord[] = [];

    // The version an admin has made live, or the built-in one.
    const prompt = await this.prompts.live();
    const system = buildSystemPrompt(prompt.content, client);
    const trace = new TraceRecorder({
      promptVersion: prompt.version,
      userId: conversation.userId,
      conversationId: conversation.id,
      input: conversation.message,
      system,
      model: this.llm?.model ?? null,
    });
    let failure: unknown;

    try {
      for await (const event of this.run(
        conversation,
        system,
        signal,
        record,
        trace
      )) {
        if (event.type === 'delta') shown += event.text;
        if (event.type === 'tool') {
          const { type: _type, ...tool } = event;
          used.set(tool.id, tool);
        }
        yield event;
      }
    } catch (error) {
      failure = error;
      throw error;
    } finally {
      if (shown.trim() || record.length > 0) {
        await this.conversations.saveReply(
          conversation.id,
          shown.trim(),
          // A tool still marked started was cut off with the reply.
          [...used.values()].map((tool) =>
            tool.status === 'started' ? { ...tool, status: 'failed' } : tool
          ),
          record
        );
      }
      // The broker leaving also ends the model call with an error; that is
      // a stop, not a failure.
      await this.traces.save(
        signal.aborted
          ? trace.finish('stopped', shown.trim())
          : failure === undefined
            ? trace.finish('ok', shown.trim())
            : trace.finish('error', shown.trim(), failure)
      );
    }
  }

  /**
   * The loop itself, without the storing. Adds each tool call to `record`
   * and each step to `trace`.
   */
  private async *run(
    { history }: OpenConversation,
    system: string,
    signal: AbortSignal,
    record: ToolCallRecord[],
    trace: TraceRecorder
  ): AsyncGenerator<ChatEvent> {
    if (!this.llm) throw new Error('No language model is configured');

    // Grows during the loop with the model's tool calls and their results.
    const conversation: LlmMessage[] = [...history];

    for (let round = 0; round < MAX_ROUNDS; round++) {
      let text = '';
      const calls: LlmToolCall[] = [];
      let usage: TokenUsage | null = null;

      // A copy: `conversation` keeps growing after this round.
      const generation = trace.generation([...conversation]);
      try {
        for await (const chunk of this.llm.streamTurn({
          system,
          messages: conversation,
          tools: this.tools.definitions,
          signal,
        })) {
          if (chunk.type === 'text') {
            generation.firstToken();
            text += chunk.text;
            yield { type: 'delta', text: chunk.text };
          } else if (chunk.type === 'tool_call') {
            calls.push(chunk.call);
          } else {
            usage = {
              inputTokens: chunk.inputTokens,
              outputTokens: chunk.outputTokens,
            };
          }
        }
      } catch (error) {
        generation.fail(error);
        throw error;
      }
      generation.end(
        {
          text,
          // Arguments parsed, so the trace shows JSON and not escaped text.
          toolCalls: calls.map((call) => ({
            ...call,
            arguments: parsedOrRaw(call.arguments),
          })),
        },
        usage
      );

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

        const startedAt = new Date();
        const startedTick = performance.now();
        const outcome = await this.tools.run(call.name, call.arguments);
        const ran = {
          name: call.name,
          arguments: parsedOrRaw(call.arguments),
          result: parsedOrRaw(outcome.content),
          ok: outcome.ok,
          durationMs: Math.round(performance.now() - startedTick),
        };
        record.push({ id: call.id, ...ran });
        trace.tool({ ...ran, startedAt });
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
