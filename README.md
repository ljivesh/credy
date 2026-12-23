# Credy

Starter for the Credy project: a Next.js app with email + password auth, a
dashboard shell, and PostgreSQL through Prisma, laid out as a pnpm monorepo so
a NestJS API can be added next to it.

## Layout

```
apps/web        Next.js 16 app (React 19, Tailwind 3, shadcn/ui, better-auth)
packages/db     Prisma schema, migrations and client, imported as @credy/db
apps/api        not created yet: the NestJS API goes here and imports @credy/db
```

One `.env` at the repo root is read by both `apps/web` and `packages/db`.

## Run locally

Needs Node 22.18+ (or 24), pnpm and Docker.

```bash
cp .env.example .env      # then set BETTER_AUTH_SECRET (openssl rand -base64 32)
pnpm install              # also generates the Prisma client
pnpm db:up                # PostgreSQL 17 on 127.0.0.1:5440
pnpm db:deploy            # apply migrations
pnpm dev                  # http://localhost:3000
```

## Scripts

| Command | What it does |
| --- | --- |
| `pnpm dev` / `pnpm build` / `pnpm start` | Run, build or serve the web app |
| `pnpm typecheck` | `tsc --noEmit` in every package |
| `pnpm lint` | Biome check on `apps/web/src` |
| `pnpm test` | Vitest in every package (needs the database running and migrated) |
| `pnpm db:migrate` | Create and apply a migration after editing `schema.prisma` |
| `pnpm db:deploy` | Apply existing migrations (CI, production) |
| `pnpm db:generate` | Regenerate the Prisma client |
| `pnpm db:studio` | Open Prisma Studio |

## Database

`packages/db/prisma/schema.prisma` has five tables: `user`, `session`,
`account` and `verification` (owned by better-auth) and `rate_limit` (backs
better-auth's rate limiter). Add your own models to the same file and run
`pnpm db:migrate`.

The tests hit the real database:

- `packages/db/test/db.test.ts`: Prisma CRUD, unique and foreign-key
  constraints, cascade deletes.
- `apps/web/src/lib/auth.test.ts`: sign up, sign in, session lookup, profile
  update, rate-limit rows and account deletion through better-auth's handler.

## Auth

Email + password only, configured in `apps/web/src/lib/auth.ts`. There is no
email verification, password reset, OAuth or captcha. Deleting an account
requires the current password.

## Pinned packages

Everything else is on its latest version as of 2026-12-23.

- `prisma`, `@prisma/client`, `@prisma/adapter-pg` at 7.10.1: Prisma 8 no
  longer ships `@prisma/client`, and better-auth's Prisma adapter supports
  Prisma 5 to 7.
- `tailwindcss` at 3.4: v4 replaces the config file and CSS pipeline, which
  would change the existing styles.
- `hugeicons-react` at 0.3.0: 0.3.1 was published without its build output and
  0.4.0 is a rewrite with a different API.
