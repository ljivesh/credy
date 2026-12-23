import { z } from 'zod';
import { clientInputsSchema } from './client-inputs.js';

export const CHAT_MESSAGE_MAX = 8000;
/** How many of the latest messages the model is given as context. */
export const CHAT_HISTORY_MAX = 40;
export const CONVERSATION_TITLE_MAX = 60;

/** One turn of the conversation. The system prompt is added by the API. */
export const chatMessageSchema = z.object({
  role: z.enum(['user', 'assistant'], {
    error: 'Role must be user or assistant',
  }),
  content: z
    .string({ error: 'Message is required' })
    .trim()
    .min(1, 'Message is required')
    .max(
      CHAT_MESSAGE_MAX,
      `Message cannot be longer than ${CHAT_MESSAGE_MAX} characters`
    ),
});

/** The tools the assistant can use. The names are shown to no one; the web app labels them. */
export const chatToolNameSchema = z.enum([
  'calculate_borrowing_power',
  'get_lender_rules',
]);

/** One use of a tool by the assistant while writing a reply. */
export const toolUseSchema = z.object({
  /** Identifies one use of a tool: `started` then `finished` or `failed`. */
  id: z.string(),
  name: chatToolNameSchema,
  status: z.enum(['started', 'finished', 'failed']),
});

/**
 * What the browser sends to POST /chat: only the new message. The earlier
 * turns are loaded from the database by the API, so the browser cannot
 * rewrite what was said before.
 */
export const chatRequestSchema = z.object({
  /** The conversation to continue. Leave out to start a new one. */
  conversationId: z.string().min(1).optional(),
  message: chatMessageSchema.shape.content,
  /**
   * The client the broker has on screen, if any, so "this client" and
   * "what if they..." questions have something to refer to. Only the
   * validated details are accepted, never free text.
   */
  client: clientInputsSchema.optional(),
  /** The saved scenario on screen, if any; the conversation is filed under it. */
  scenarioId: z.string().min(1).optional(),
});

/**
 * One event of the reply stream. The API sends one `conversation` event,
 * then `delta` events with the next piece of text and `tool` events as the
 * assistant uses its tools, then exactly one `done` or `error`.
 */
export const chatEventSchema = z.discriminatedUnion('type', [
  /** Always first: which conversation this reply belongs to. */
  z.object({
    type: z.literal('conversation'),
    id: z.string(),
    title: z.string(),
  }),
  z.object({ type: z.literal('delta'), text: z.string() }),
  toolUseSchema.extend({ type: z.literal('tool') }),
  z.object({ type: z.literal('done') }),
  z.object({ type: z.literal('error'), message: z.string() }),
]);

/** A conversation in the history list. Dates are ISO strings. */
export const conversationSummarySchema = z.object({
  id: z.string(),
  title: z.string(),
  updatedAt: z.iso.datetime(),
  /** The saved scenario it is about, if any. */
  scenarioId: z.string().nullable(),
  scenarioName: z.string().nullable(),
});

/** A stored message, as it was shown on screen. */
export const storedMessageSchema = chatMessageSchema.extend({
  id: z.string(),
  tools: z.array(toolUseSchema),
});

/** A conversation with its messages, oldest first. */
export const conversationSchema = conversationSummarySchema.extend({
  messages: z.array(storedMessageSchema),
});

export type ToolUse = z.infer<typeof toolUseSchema>;
export type ConversationSummary = z.infer<typeof conversationSummarySchema>;
export type StoredMessage = z.infer<typeof storedMessageSchema>;
export type Conversation = z.infer<typeof conversationSchema>;
export type ChatMessage = z.infer<typeof chatMessageSchema>;
export type ChatRequest = z.infer<typeof chatRequestSchema>;
export type ChatToolName = z.infer<typeof chatToolNameSchema>;
export type ChatEvent = z.infer<typeof chatEventSchema>;
