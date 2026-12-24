import { z } from 'zod';

/**
 * Environment variables the API needs. ConfigModule runs `validateEnv` at
 * startup, so the process exits with a clear message if one is missing.
 */
const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DATABASE_URL: z.url(),
  // The same two values the web app uses, so the API can read the session
  // cookie the web app sets.
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.url(),
  // The AI assistant's model: any service that speaks the OpenAI chat
  // completions API. Optional, so the API (and CI) runs without a key; the
  // chat endpoint then answers 503.
  LLM_API_KEY: z.string().min(1).optional(),
  LLM_BASE_URL: z.url().optional(),
  LLM_MODEL: z.string().min(1).optional(),
  // Assistant messages one user may send per UTC day. The model runs on
  // the operator's key, so open sign-up needs a cap. 0 turns the limit off.
  ASSISTANT_DAILY_LIMIT: z.coerce.number().int().min(0).default(50),
});

export type Env = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): Env {
  const result = envSchema.safeParse(config);
  if (!result.success) {
    throw new Error(
      `Invalid environment variables:\n${z.prettifyError(result.error)}`
    );
  }
  return result.data;
}
