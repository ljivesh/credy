import type { ChatMessage } from '@credy/schemas';
import OpenAI from 'openai';

/** Injection token for the language model. */
export const LLM = Symbol('LLM');

/**
 * The one thing the chat feature needs from a language model. Everything
 * else in the API talks to this, so tests swap in a fake and the provider
 * can change without touching the endpoint.
 */
export interface Llm {
  /** Yields the reply piece by piece as the model writes it. */
  streamReply(
    system: string,
    messages: ChatMessage[],
    signal: AbortSignal
  ): AsyncIterable<string>;
}

export interface LlmConfig {
  apiKey: string;
  /** e.g. https://api.minimax.io/v1. Omit for OpenAI itself. */
  baseURL?: string;
  model: string;
}

/** A model behind the OpenAI chat completions API (MiniMax, OpenAI, ...). */
export class OpenAiLlm implements Llm {
  private readonly client: OpenAI;

  constructor(private readonly config: LlmConfig) {
    this.client = new OpenAI({
      apiKey: config.apiKey,
      baseURL: config.baseURL,
    });
  }

  async *streamReply(
    system: string,
    messages: ChatMessage[],
    signal: AbortSignal
  ): AsyncIterable<string> {
    const stream = await this.client.chat.completions.create(
      {
        model: this.config.model,
        stream: true,
        messages: [{ role: 'system', content: system }, ...messages],
      },
      // Stops the request to the provider when the browser goes away.
      { signal }
    );

    for await (const chunk of stream) {
      // Only the answer. Reasoning models also send their thinking, in a
      // separate field (reasoning_content), which is not shown to the user.
      const text = chunk.choices[0]?.delta?.content;
      if (text) yield text;
    }
  }
}
