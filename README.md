# Credy

Starter for the Credy project: a Next.js app with email + password auth, a
dashboard shell, and PostgreSQL through Prisma, laid out as a pnpm monorepo so
a NestJS API can be added next to it.

## Layout

```
apps/web        Next.js 16 app (React 19, Tailwind 3, shadcn/ui, better-auth)
packages/db     Prisma schema, migrations, seed and client, imported as @credy/db
packages/schemas  Zod schemas shared by the web app and the API (@credy/schemas)
apps/api        NestJS 12 REST API (ESM), imports @credy/db
```

One `.env` at the repo root is read by `apps/web`, `apps/api` and `packages/db`.

## Run locally

Needs Node 22.18+ (or 24), pnpm and Docker.

```bash
cp .env.example .env      # then set BETTER_AUTH_SECRET (openssl rand -base64 32)
pnpm install              # also generates the Prisma client
pnpm db:up                # PostgreSQL 17 on 127.0.0.1:5440
pnpm db:deploy            # apply migrations
pnpm db:seed              # add the three lenders
pnpm dev                  # web on http://localhost:3000, API on http://localhost:4000
```

## Scripts

| Command | What it does |
| --- | --- |
| `pnpm dev` | Run the web app and the API together (`dev:web`, `dev:api` for one) |
| `pnpm build` | Build the shared packages, the API and the web app |
| `pnpm start` / `pnpm start:api` | Serve the built web app / API |
| `pnpm typecheck` | `tsc --noEmit` in every package |
| `pnpm lint` | Biome check on `apps/web/src` |
| `pnpm test` | Vitest in every package (needs the database running and migrated) |
| `pnpm db:migrate` | Create and apply a migration after editing `schema.prisma` |
| `pnpm db:deploy` | Apply existing migrations (CI, production) |
| `pnpm db:seed` | Add the three lenders from the brief (skips ones already there) |
| `pnpm db:make-admin <email>` | Give an existing user the admin role |
| `pnpm db:generate` | Regenerate the Prisma client and recompile `@credy/db` |
| `pnpm db:studio` | Open Prisma Studio |

## Database

`packages/db/prisma/schema.prisma` has six tables: `user`, `session`,
`account` and `verification` (owned by better-auth, with the admin plugin's
role and ban columns), `rate_limit` (backs
better-auth's rate limiter) and `lender`. Add your own models to the same
file and run `pnpm db:migrate`.

### Lenders

Each lender's rules are one row in `lender`, so adding a lender needs no code
change. Percentages are stored as written in the brief (`6.09` means 6.09%)
in `Decimal(5, 2)` columns; minimum living expenses are whole dollars per
month. `toLender()` from `@credy/db` turns a row into plain numbers.

`pnpm db:seed` adds Lender A, B and C (data in `packages/db/src/seed.ts`). It
matches by name and leaves existing lenders alone, so it is safe to run again
and never overwrites edited rules.

### Validation schemas

`packages/schemas` holds the Zod schemas, so the web form and the API
validate with the same rules and error messages:

- `lenderRulesSchema` / `lenderSchema`: a lender's rules (used by the seed).
- `clientInputsSchema`: the client details from section 1 of the brief
  (no negative amounts, whole-number dependants, loan term 1 to 40 years,
  default 30).

Every primary key is a [nanoid](https://github.com/ai/nanoid) (21 URL-safe
characters). Give new models `id String @id @default(nanoid())` and Prisma
fills the id in. better-auth creates its rows with the same format through
`newId()` from `@credy/db`; use that helper anywhere else an id is needed
before the insert.

The tests hit the real database:

- `packages/db/test/db.test.ts`: Prisma CRUD, unique and foreign-key
  constraints, cascade deletes.
- `packages/db/test/lender.test.ts`: the seed stores the brief's exact rules
  and is repeatable; decimals, unique names.
- `apps/web/src/lib/auth.test.ts`: sign up, sign in, session lookup, profile
  update, rate-limit rows and account deletion through better-auth's handler.

## API

`apps/api` is a NestJS service on port `API_PORT` (default 4000).

- `GET /health`: the process is up.
- `GET /health/db`: the database answers a query (503 if not).
- `GET /lenders`: every lender and its rules, sorted by name.
- `src/config/env.ts` validates environment variables at startup.
- `src/prisma/prisma.module.ts` makes `PrismaClient` injectable in any module.
- CORS allows `NEXT_PUBLIC_APP_URL`. Requests are not authenticated yet.

### Calculator

`apps/api/src/calculator/` holds the borrowing power maths (section 3 of the
brief). Nothing in the web app calculates.

- `calculator.ts`: pure functions with no database or NestJS in them.
  `calculateForLender(inputs, lender)` returns one lender's result with the
  working behind it; `compareLenders(inputs, lenders)` ranks all of them.
- `calculator.service.ts`: loads the lenders from the database and calls
  `compareLenders`. `CalculatorModule` exports it for the REST endpoint and
  the AI assistant's tool, so both use the same code.
- The result shape (`lenderResultSchema`, `borrowingPowerSchema`) is in
  `@credy/schemas`, shared with the web app.
- `calculator.spec.ts` has the brief's nine reference rows plus edge cases
  (zero and negative surplus, DTI already exceeded, rounding down to
  $1,000, 1 to 40 year terms, very large amounts, a 0% rate).

Assumptions where the brief is silent:

- A DTI limit below $0 (existing debts already over the cap) is reported as
  $0, and DTI is named as the limit applied.
- When the two limits are equal, servicing is named as the limit applied,
  matching the brief's $0 cases.
- "The lender that offers the most" can be a tie (case 2: A and C both offer
  $935,000). All tied lenders are marked best; the one with the lower
  repayment is listed first. Nobody is best when every lender offers $0.
- Amounts are JavaScript numbers, rounded to the cent only in the output,
  never between steps.

There is no HTTP endpoint for the calculator yet.

Tests: `*.spec.ts` are unit tests, `test/*.e2e-spec.ts` boot the app against
the real database.

`@credy/db` is compiled to `packages/db/dist` on install. After changing
`schema.prisma`, `pnpm db:migrate` then `pnpm db:generate`.

## Calculator page

`/calculator` collects the client details (section 1 of the brief) as a
4-step guided flow instead of one long form: Applicants, Income, Expenses,
then Loan with a review of every answer. Ten inputs in four topical steps
keeps each screen short without costing a broker ten clicks.

- **One form:** a single react-hook-form instance validated with
  `clientInputsSchema` from `@credy/schemas`, the same schema the API will
  use. "Next" checks only the current step's fields (`form.trigger`);
  Calculate checks everything and jumps to the first step with an error.
- **Inputs:** choice cards for single/couple, a − / + counter for
  dependants, money boxes that show `12,800` while the form holds `12800`
  (`src/lib/money.ts`, unit tested), and a slider with presets for the term.
- **Snapshot panel:** the answers so far, updating as you type. Sticky
  beside the form on wide screens, a collapsed bar under it on phones.
- **Keyboard:** each step focuses its first control and Enter moves on.
  Motion is turned off for people who ask their system for reduced motion.
- **State:** Zustand (`src/lib/store/scenario-store.ts`) holds the draft,
  the current step and the last submitted inputs, in memory only, so
  leaving the page and coming back resumes where you were.
- **API client:** `src/lib/api.ts` is the fetch wrapper for the NestJS API
  (`NEXT_PUBLIC_API_URL`). The page does not call it yet: lenders are not
  listed before calculating, they will appear with the results.
- Code is in `apps/web/src/app/_components/calculator/`; the steps and
  their fields are listed in `steps.ts`.
- Calculate only stores the inputs and shows a confirmation for now; there
  is no calculator endpoint yet.

## Auth

Email + password only, configured in `apps/web/src/lib/auth.ts`. There is no
email verification, password reset, OAuth or captcha. Deleting an account
requires the current password.

### Roles

Every account is a normal user; an admin is the same account with access to
the pages under `/admin` on top (lenders today, AI settings later). Roles
come from better-auth's admin plugin, which adds `user.role` (`user` or
`admin`), puts it in the session and refuses a role sent at sign-up.

- Make the first admin with `pnpm db:make-admin <email>` after signing up.
  The role is cached in the session cookie for 5 minutes, so sign out and in
  again to see the change.
- `apps/web/src/app/(dashboard)/admin/layout.tsx` checks the role on the
  server for every admin page: signed-out visitors go to the sign-in popup,
  normal users get a 404. The sidebar's Admin group is only a convenience.
- `/admin/lenders` lists the lenders, read-only for now.
- The plugin also adds ban and impersonation columns and the
  `/api/auth/admin/*` endpoints (admins only). The app does not use them yet.
- The NestJS API does not check sessions or roles yet.

## Pinned packages

Everything else is on its latest version as of 2026-12-23.

- `prisma`, `@prisma/client`, `@prisma/adapter-pg` at 7.10.1: Prisma 8 no
  longer ships `@prisma/client`, and better-auth's Prisma adapter supports
  Prisma 5 to 7.
- `typescript` at 6.x in `apps/api` only: the Nest CLI cannot build with
  TypeScript 7 yet.
- `tailwindcss` at 3.4: v4 replaces the config file and CSS pipeline, which
  would change the existing styles.
- `hugeicons-react` at 0.3.0: 0.3.1 was published without its build output and
  0.4.0 is a rewrite with a different API.
