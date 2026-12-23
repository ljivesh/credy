import { z } from 'zod';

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

/**
 * What the browser sends to POST /chat: the whole conversation so far,
 * ending with the user's new message. The API keeps no chat history.
 */
export const chatRequestSchema = z.object({
  messages: z
    .array(chatMessageSchema, { error: 'Messages are required' })
    .min(1, 'Send at least one message')
    .max(CHAT_HISTORY_MAX, 'The conversation is too long. Start a new chat.')
    .refine((messages) => messages.at(-1)?.role === 'user', {
      error: 'The last message must be from the user',
    }),
});

/**
 * One event of the reply stream. The API sends a run of `delta` events with
 * the next piece of text, then exactly one `done` or `error`.
 */
export const chatEventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('delta'), text: z.string() }),
  z.object({ type: z.literal('done') }),
  z.object({ type: z.literal('error'), message: z.string() }),
]);

export type ChatMessage = z.infer<typeof chatMessageSchema>;
export type ChatRequest = z.infer<typeof chatRequestSchema>;
export type ChatEvent = z.infer<typeof chatEventSchema>;
