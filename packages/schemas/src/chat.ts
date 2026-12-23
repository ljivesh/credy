import { z } from 'zod';
import { clientInputsSchema } from './client-inputs.js';

export const CHAT_MESSAGE_MAX = 8000;
export const CHAT_HISTORY_MAX = 50;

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

/**
 * What the browser sends to POST /chat: the whole conversation so far,
 * ending with the user's new message. The API keeps no chat history.
 */
export const chatRequestSchema = z.object({
  /**
   * The client the broker has on screen, if any, so "this client" and
   * "what if they..." questions have something to refer to. Only the
   * validated details are accepted, never free text.
   */
  client: clientInputsSchema.optional(),
  messages: z
    .array(chatMessageSchema, { error: 'Messages are required' })
    .min(1, 'Send at least one message')
    .max(CHAT_HISTORY_MAX, 'The conversation is too long. Start a new chat.')
    .refine((messages) => messages.at(-1)?.role === 'user', {
      error: 'The last message must be from the user',
    }),
});

/**
 * One event of the reply stream. The API sends `delta` events with the next
 * piece of text and `tool` events as the assistant uses its tools, then
 * exactly one `done` or `error`.
 */
export const chatEventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('delta'), text: z.string() }),
  z.object({
    type: z.literal('tool'),
    /** Identifies one use of a tool: `started` then `finished` or `failed`. */
    id: z.string(),
    name: chatToolNameSchema,
    status: z.enum(['started', 'finished', 'failed']),
  }),
  z.object({ type: z.literal('done') }),
  z.object({ type: z.literal('error'), message: z.string() }),
]);

export type ChatMessage = z.infer<typeof chatMessageSchema>;
export type ChatRequest = z.infer<typeof chatRequestSchema>;
export type ChatToolName = z.infer<typeof chatToolNameSchema>;
export type ChatEvent = z.infer<typeof chatEventSchema>;
