import OpenAI from 'openai';

/** Injection token for the language model. */
export const LLM = Symbol('LLM');

/** The model asking for a tool to be run. `arguments` is JSON text. */
export interface LlmToolCall {
  id: string;
  name: string;
  arguments: string;
}

/** One entry of the conversation as the model sees it. */
export type LlmMessage =
  | { role: 'user'; content: string }
  | { role: 'assistant'; content: string; toolCalls?: LlmToolCall[] }
  /** What a tool answered, matched to its call by id. */
  | { role: 'tool'; toolCallId: string; content: string };

/** A tool the model may call. `parameters` is a JSON Schema object. */
export interface LlmTool {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

/** What the model produces in one turn: text, and/or requests to run tools. */
export type LlmChunk =
  | { type: 'text'; text: string }
  | { type: 'tool_call'; call: LlmToolCall }
  /** Token counts for the turn, once, if the provider reports them. */
  | { type: 'usage'; inputTokens: number; outputTokens: number };

export interface LlmTurn {
  system: string;
  messages: LlmMessage[];
  tools: LlmTool[];
  signal: AbortSignal;
}

/**
 * The one thing the chat feature needs from a language model: one turn.
 * Everything else in the API talks to this, so tests swap in a fake and the
 * provider can change without touching the endpoint or the tools.
 */
export interface Llm {
  /** The model's name, for the traces. */
  readonly model?: string;
  /**
   * Yields the turn as the model writes it: text piece by piece, and each
   * tool call once it is complete.
   */
  streamTurn(turn: LlmTurn): AsyncIterable<LlmChunk>;
}

export interface LlmConfig {
  apiKey: string;
  /** e.g. https://api.minimax.io/v1. Omit for OpenAI itself. */
  baseURL?: string;
  model: string;
}

type OpenAiMessage = OpenAI.Chat.Completions.ChatCompletionMessageParam;

/** Our message shape, written the way the chat completions API wants it. */
function toOpenAiMessage(message: LlmMessage): OpenAiMessage {
  if (message.role === 'tool') {
    return {
      role: 'tool',
      tool_call_id: message.toolCallId,
      content: message.content,
    };
  }
  if (message.role === 'assistant' && message.toolCalls?.length) {
    return {
      role: 'assistant',
      content: message.content || null,
      tool_calls: message.toolCalls.map((call) => ({
        id: call.id,
        type: 'function',
        function: { name: call.name, arguments: call.arguments },
      })),
    };
  }
  return { role: message.role, content: message.content };
}

/**
 * How long one request to the model may take before it is given up on.
 * A slow provider then becomes an error the broker sees, not a reply that
 * hangs. The SDK's own default is 10 minutes.
 */
export const LLM_TIMEOUT_MS = 60_000;

/**
 * A provider error, made safe to log: only its HTTP status and message,
 * with the API key removed should the provider echo it back. The original
 * error object is dropped, since it can carry request headers.
 */
export function safeLlmError(error: unknown, apiKey: string): Error {
  const status =
    typeof error === 'object' && error !== null && 'status' in error
      ? ` (HTTP ${String(error.status)})`
      : '';
  const message = error instanceof Error ? error.message : String(error);
  return new Error(
    `Model request failed${status}: ${message.replaceAll(apiKey, '[redacted]')}`
  );
}

/** A model behind the OpenAI chat completions API (MiniMax, OpenAI, ...). */
export class OpenAiLlm implements Llm {
  private readonly client: OpenAI;

  constructor(private readonly config: LlmConfig) {
    this.client = new OpenAI({
      apiKey: config.apiKey,
      baseURL: config.baseURL,
      timeout: LLM_TIMEOUT_MS,
      // One retry on a dropped connection or a 5xx, then give up.
      maxRetries: 1,
    });
  }

  get model(): string {
    return this.config.model;
  }

  async *streamTurn(turn: LlmTurn): AsyncIterable<LlmChunk> {
    try {
      yield* this.stream(turn);
    } catch (error) {
      throw safeLlmError(error, this.config.apiKey);
    }
  }

  private async *stream({
    system,
    messages,
    tools,
    signal,
  }: LlmTurn): AsyncIterable<LlmChunk> {
    const stream = await this.client.chat.completions.create(
      {
        model: this.config.model,
        stream: true,
        // Asks for one last chunk carrying the token counts.
        stream_options: { include_usage: true },
        messages: [
          { role: 'system', content: system },
          ...messages.map(toOpenAiMessage),
        ],
        tools: tools.map((tool) => ({
          type: 'function',
          function: {
            name: tool.name,
            description: tool.description,
            parameters: tool.parameters,
          },
        })),
      },
      // Stops the request to the provider when the browser goes away.
      { signal }
    );

    // A tool call arrives in pieces: first its id and name, then its
    // arguments a few characters at a time. `index` says which call a
    // piece belongs to, since the model can ask for several at once.
    const calls: LlmToolCall[] = [];

    for await (const chunk of stream) {
      // The usage chunk comes last and has no choices.
      if (chunk.usage) {
        yield {
          type: 'usage',
          inputTokens: chunk.usage.prompt_tokens,
          outputTokens: chunk.usage.completion_tokens,
        };
      }

      const delta = chunk.choices[0]?.delta;
      if (!delta) continue;

      // Only the answer. Reasoning models also send their thinking, in a
      // separate field (reasoning_content), which is not shown to the user.
      if (delta.content) yield { type: 'text', text: delta.content };

      for (const piece of delta.tool_calls ?? []) {
        const call = (calls[piece.index] ??= { id: '', name: '', arguments: '' });
        if (piece.id) call.id = piece.id;
        if (piece.function?.name) call.name += piece.function.name;
        if (piece.function?.arguments) {
          call.arguments += piece.function.arguments;
        }
      }
    }

    // Complete only now that the stream has ended.
    for (const call of calls) {
      if (call) yield { type: 'tool_call', call };
    }
  }
}
