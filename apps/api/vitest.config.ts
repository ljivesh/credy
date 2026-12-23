import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    root: './',
    // *.spec.ts: unit tests next to the code. *.e2e-spec.ts: HTTP tests that
    // need the database (`pnpm db:up && pnpm db:deploy`).
    include: ['src/**/*.spec.ts', 'test/**/*.e2e-spec.ts'],
  },
});
