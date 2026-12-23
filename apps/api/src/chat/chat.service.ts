import type { ChatMessage } from '@credy/schemas';
import { Inject, Injectable } from '@nestjs/common';
import { LLM, type Llm } from './llm.js';

/**
 * Sent to the model before every conversation. The assistant has no
 * calculator yet, so it is told not to produce borrowing figures.
 */
export const SYSTEM_PROMPT = `You are the assistant inside Credy, a tool mortgage brokers use to compare how much different lenders will lend a client.

Help the broker with questions about home loans and borrowing power: living expenses, serviceability, assessment rates and buffers, debt-to-income limits, rental income shading, credit card commitments, repayments.

Rules:
- Be brief and direct. Use plain language and short paragraphs or lists.
- You cannot run the borrowing power calculator in this chat. Never state or estimate a specific borrowing amount, limit or repayment for a client; explain the concept and tell the broker to use the Calculator page for figures.
- Do not invent lender names, rates or policies.
- This is general information for a broker, not financial advice to a consumer.
- If asked about something unrelated to lending, say that is outside what you help with here.`;

@Injectable()
export class ChatService {
  constructor(@Inject(LLM) private readonly llm: Llm | null) {}

  /** False when no model is configured (no LLM_API_KEY / LLM_MODEL). */
  get isConfigured(): boolean {
    return this.llm !== null;
  }

  /** The assistant's reply to the conversation, piece by piece. */
  streamReply(
    messages: ChatMessage[],
    signal: AbortSignal
  ): AsyncIterable<string> {
    if (!this.llm) throw new Error('No language model is configured');
    return this.llm.streamReply(SYSTEM_PROMPT, messages, signal);
  }
}
