// PrismaClient must be a real import, not `import type`: NestJS injects it.
import { PrismaClient } from '@credy/db';
import {
  CHAT_HISTORY_MAX,
  CONVERSATION_TITLE_MAX,
  type ChatMessage,
  type ChatRequest,
  type Conversation,
  type ConversationSummary,
  type ToolUse,
  toolUseSchema,
} from '@credy/schemas';
import { Injectable, NotFoundException } from '@nestjs/common';

/** A conversation that is ready for the model to reply to. */
export interface OpenConversation {
  id: string;
  title: string;
  /** The stored turns, oldest first, ending with the new user message. */
  history: ChatMessage[];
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
        messages: { orderBy: { position: 'asc' } },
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
        title,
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

    const history: ChatMessage[] = stored
      // A reply that was stopped before any text has nothing for the model.
      .filter((row) => row.content.trim())
      .map((row) => ({
        role: row.role === 'user' ? 'user' : 'assistant',
        content: row.content,
      }));
    if (!isRetry) history.push({ role: 'user', content: message });

    return { id: existing.id, title: existing.title, history };
  }

  /** Stores the assistant's reply, complete or cut short. */
  async saveReply(
    conversationId: string,
    content: string,
    tools: ToolUse[]
  ): Promise<void> {
    await this.db.conversation.update({
      where: { id: conversationId },
      data: {
        updatedAt: new Date(),
        messages: { create: { role: 'assistant', content, tools } },
      },
    });
  }
}
