// PrismaClient must be a real import, not `import type`: NestJS injects it.
import { PrismaClient } from '@credy/db';
import {
  CHAT_HISTORY_MAX,
  CONVERSATION_TITLE_MAX,
  type ChatRequest,
  type Conversation,
  type ConversationSummary,
  type ToolUse,
  toolUseSchema,
} from '@credy/schemas';
import { Injectable, NotFoundException } from '@nestjs/common';
import { z } from 'zod';
import type { LlmMessage } from './llm.js';

/**
 * How many of the latest successful tool calls are given back to the model
 * with their results on a follow-up, so it has the real figures in front of
 * it and not only its own summary of them. Older ones are left out to keep
 * the context small.
 */
export const REPLAYED_TOOL_CALLS = 2;

/** A conversation that is ready for the model to reply to. */
export interface OpenConversation {
  id: string;
  /** Who is asking. */
  userId: string;
  title: string;
  /** The new question. */
  message: string;
  /** The stored turns, oldest first, ending with the new user message. */
  history: LlmMessage[];
}

// What every query selects to build a summary.
const summaryFields = {
  id: true,
  title: true,
  updatedAt: true,
  scenarioId: true,
  scenario: { select: { name: true } },
} as const;

interface SummaryRow {
  id: string;
  title: string;
  updatedAt: Date;
  scenarioId: string | null;
  scenario: { name: string } | null;
}

function toSummary(row: SummaryRow): ConversationSummary {
  return {
    id: row.id,
    title: row.title,
    updatedAt: row.updatedAt.toISOString(),
    scenarioId: row.scenarioId,
    scenarioName: row.scenario?.name ?? null,
  };
}

/**
 * The full record of one tool call, kept for logs and audit: what the
 * model asked for and exactly what it was told. The chat view gets only
 * the short ToolUse (name and status).
 */
const toolCallRecordSchema = z.object({
  id: z.string(),
  /** As the model wrote it, so a made-up tool name is recorded too. */
  name: z.string(),
  /** Parsed if the model sent valid JSON, otherwise its raw text. */
  arguments: z.unknown(),
  /** What the tool answered: its result, or the error the model was given. */
  result: z.unknown(),
  ok: z.boolean(),
  durationMs: z.number(),
});
export type ToolCallRecord = z.infer<typeof toolCallRecordSchema>;

/** What `begin` reads of a stored message. */
interface StoredRow {
  role: string;
  content: string;
  toolCalls: unknown;
}

/**
 * Stored messages as the model should see them: the text of each turn,
 * plus the latest REPLAYED_TOOL_CALLS successful tool calls with their
 * results, placed just before the reply they led to.
 */
export function toModelHistory(rows: StoredRow[]): LlmMessage[] {
  const parsed = rows.map((row) => ({
    ...row,
    // Parsed, not cast: it is a JSON column. Failed calls are not replayed.
    calls: toolCallRecordSchema
      .array()
      .parse(row.toolCalls)
      .filter((call) => call.ok),
  }));
  const replayed = new Set(
    parsed
      .flatMap((row) => row.calls)
      .slice(-REPLAYED_TOOL_CALLS)
  );

  const history: LlmMessage[] = [];
  for (const row of parsed) {
    if (row.role === 'user') {
      history.push({ role: 'user', content: row.content });
      continue;
    }
    const calls = row.calls.filter((call) => replayed.has(call));
    if (calls.length > 0) {
      // The same shape as in the live loop: the request, then each result.
      history.push({
        role: 'assistant',
        content: '',
        toolCalls: calls.map((call) => ({
          id: call.id,
          name: call.name,
          arguments: JSON.stringify(call.arguments),
        })),
      });
      for (const call of calls) {
        history.push({
          role: 'tool',
          toolCallId: call.id,
          content: JSON.stringify(call.result),
        });
      }
    }
    // A reply that was stopped before any text has nothing more to add.
    if (row.content.trim()) {
      history.push({ role: 'assistant', content: row.content });
    }
  }
  return history;
}

/** The first question, cut at a word if it is long. */
export function titleFrom(message: string): string {
  const oneLine = message.replace(/\s+/g, ' ').trim();
  if (oneLine.length <= CONVERSATION_TITLE_MAX) return oneLine;
  const cut = oneLine.slice(0, CONVERSATION_TITLE_MAX);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 20 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

/**
 * Chat history. Every method takes the owner's user id and only ever
 * touches that user's rows; someone else's conversation looks like a
 * missing one.
 */
@Injectable()
export class ConversationsService {
  constructor(private readonly db: PrismaClient) {}

  /** The user's conversations, most recent first. */
  async list(
    userId: string,
    scenarioId?: string
  ): Promise<ConversationSummary[]> {
    const rows = await this.db.conversation.findMany({
      where: { userId, scenarioId },
      orderBy: { updatedAt: 'desc' },
      select: summaryFields,
    });
    return rows.map(toSummary);
  }

  async get(userId: string, id: string): Promise<Conversation> {
    const row = await this.db.conversation.findFirst({
      where: { id, userId },
      select: {
        ...summaryFields,
        // Named columns: the tool call records stay on the server.
        messages: {
          orderBy: { position: 'asc' },
          select: { id: true, role: true, content: true, tools: true },
        },
      },
    });
    if (!row) throw new NotFoundException('Conversation not found');
    return {
      ...toSummary(row),
      messages: row.messages.map((message) => ({
        id: message.id,
        role: message.role === 'user' ? 'user' : 'assistant',
        content: message.content,
        // Parsed, not cast: it is a JSON column.
        tools: toolUseSchema.array().parse(message.tools),
      })),
    };
  }

  async remove(userId: string, id: string): Promise<void> {
    // deleteMany, so the owner check and the delete are one query.
    const { count } = await this.db.conversation.deleteMany({
      where: { id, userId },
    });
    if (count === 0) throw new NotFoundException('Conversation not found');
  }

  /**
   * Stores the user's new message, in the conversation named by the request
   * or in a new one, and returns the turns the model should see.
   */
  async begin(
    userId: string,
    { conversationId, message, scenarioId }: ChatRequest
  ): Promise<OpenConversation> {
    // A scenario id that is not the caller's is ignored, not an error: the
    // scenario may have been deleted while the chat was open.
    const scenario = scenarioId
      ? await this.db.scenario.findFirst({
          where: { id: scenarioId, userId },
          select: { id: true },
        })
      : null;

    if (!conversationId) {
      const title = titleFrom(message);
      const created = await this.db.conversation.create({
        data: {
          userId,
          title,
          scenarioId: scenario?.id,
          messages: { create: { role: 'user', content: message } },
        },
      });
      return {
        id: created.id,
        userId,
        title,
        message,
        history: [{ role: 'user', content: message }],
      };
    }

    const existing = await this.db.conversation.findFirst({
      where: { id: conversationId, userId },
      select: {
        id: true,
        title: true,
        scenarioId: true,
        // The newest messages, which the model gets as context.
        messages: { orderBy: { position: 'desc' }, take: CHAT_HISTORY_MAX },
      },
    });
    if (!existing) throw new NotFoundException('Conversation not found');

    const stored = existing.messages.reverse();
    const last = stored.at(-1);
    // "Try again" after a failed reply sends the same question again; it
    // is already stored, so it is not stored twice.
    const isRetry = last?.role === 'user' && last.content === message;

    await this.db.conversation.update({
      where: { id: existing.id },
      data: {
        // File a chat that began before the client was saved under the
        // scenario once there is one. An existing link is never changed.
        scenarioId: existing.scenarioId ?? scenario?.id,
        // Set even when nothing else changes, to move it up the history.
        updatedAt: new Date(),
        messages: isRetry
          ? undefined
          : { create: { role: 'user', content: message } },
      },
    });

    const history = toModelHistory(stored);
    if (!isRetry) history.push({ role: 'user', content: message });

    return { id: existing.id, userId, title: existing.title, message, history };
  }

  /** Stores the assistant's reply, complete or cut short. */
  async saveReply(
    conversationId: string,
    content: string,
    tools: ToolUse[],
    toolCalls: ToolCallRecord[]
  ): Promise<void> {
    await this.db.conversation.update({
      where: { id: conversationId },
      data: {
        updatedAt: new Date(),
        messages: {
          create: {
            role: 'assistant',
            content,
            tools,
            // Round-tripped through JSON so Prisma gets plain JSON values.
            toolCalls: JSON.parse(JSON.stringify(toolCalls)),
          },
        },
      },
    });
  }
}
