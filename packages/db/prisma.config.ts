import path from 'node:path';
import { config } from 'dotenv';
import { defineConfig } from 'prisma/config';

// One .env at the repo root serves every app and package.
config({ path: path.resolve(import.meta.dirname, '../../.env'), quiet: true });

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    // `prisma db seed` runs this. It also loads the root .env (see above).
    seed: 'node prisma/seed.ts',
  },
  datasource: {
    // Not `env()` from prisma/config: that throws when the variable is missing,
    // which would break `prisma generate` on machines without a database.
    url: process.env.DATABASE_URL ?? '',
  },
});
