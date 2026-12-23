import { createEnv } from '@t3-oss/env-nextjs';
import { z } from 'zod';

export const env = createEnv({
  /**
   * Server-side environment variables. The build fails if one is missing or invalid.
   */
  server: {
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    DATABASE_URL: z.string().url(),
    BETTER_AUTH_SECRET: z.string().min(32),
    BETTER_AUTH_URL: z.string().url(),
    /**
     * Auth rate limiting: max requests allowed per time window (seconds).
     */
    RATE_LIMIT_MAX_REQUESTS: z.string().default('100'),
    RATE_LIMIT_TIME_WINDOW: z.string().default('60'),
  },

  /**
   * Client-side environment variables. Must be prefixed with `NEXT_PUBLIC_`.
   */
  client: {
    NEXT_PUBLIC_APP_URL: z.string().url(),
    /** Base URL of the NestJS API (apps/api), called from the browser. */
    NEXT_PUBLIC_API_URL: z.string().url().default('http://localhost:4000'),
  },

  /**
   * `process.env` can't be destructured in edge runtimes or on the client,
   * so every variable is listed by hand.
   */
  runtimeEnv: {
    NODE_ENV: process.env.NODE_ENV,
    DATABASE_URL: process.env.DATABASE_URL,
    BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
    BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
    RATE_LIMIT_MAX_REQUESTS: process.env.RATE_LIMIT_MAX_REQUESTS,
    RATE_LIMIT_TIME_WINDOW: process.env.RATE_LIMIT_TIME_WINDOW,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
  },
  /**
   * Set `SKIP_ENV_VALIDATION` to skip validation, e.g. for Docker builds.
   */
  skipValidation: !!process.env.SKIP_ENV_VALIDATION,
  /**
   * Empty strings are treated as undefined, so `SOME_VAR=''` fails a required check.
   */
  emptyStringAsUndefined: true,
});
