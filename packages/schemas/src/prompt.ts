import { z } from 'zod';

export const PROMPT_CONTENT_MIN = 50;
export const PROMPT_CONTENT_MAX = 20_000;
export const PROMPT_NOTE_MAX = 200;

/** The version number of the prompt built into the API's code. */
export const BUILT_IN_PROMPT_VERSION = 0;

/** One version of the assistant's instructions. */
export const promptVersionSchema = z.object({
  /** 0 is the built-in prompt; saved versions count from 1. */
  version: z.number().int().min(0),
  content: z.string(),
  /** What changed and why. */
  note: z.string().nullable(),
  /** The version the assistant is using now. Exactly one is live. */
  isLive: z.boolean(),
  /** Null for the built-in prompt, or if the author's account is gone. */
  createdByName: z.string().nullable(),
  /** Null for the built-in prompt. */
  createdAt: z.iso.datetime().nullable(),
  /** How many assistant replies were answered with this version. */
  replies: z.number().int(),
});
export type PromptVersion = z.infer<typeof promptVersionSchema>;

/** Every version, newest first, ending with the built-in one. */
export const promptVersionsSchema = z.array(promptVersionSchema);

export const createPromptVersionSchema = z.object({
  content: z
    .string()
    .trim()
    .min(
      PROMPT_CONTENT_MIN,
      `The prompt must be at least ${PROMPT_CONTENT_MIN} characters`
    )
    .max(
      PROMPT_CONTENT_MAX,
      `The prompt cannot be longer than ${PROMPT_CONTENT_MAX} characters`
    ),
  note: z
    .string()
    .trim()
    .max(PROMPT_NOTE_MAX, `Keep the note under ${PROMPT_NOTE_MAX} characters`)
    .optional(),
  /** Also start using it straight away. */
  makeLive: z.boolean().default(false),
});
export type CreatePromptVersion = z.input<typeof createPromptVersionSchema>;

export const setLivePromptSchema = z.object({
  /** 0 goes back to the built-in prompt. */
  version: z.number().int().min(0),
});
export type SetLivePrompt = z.infer<typeof setLivePromptSchema>;
