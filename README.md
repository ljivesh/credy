# Credy

A borrowing power calculator for mortgage brokers. Enter a client's details
once and see how much each of three lenders would lend, why the figures
differ, and ask an AI assistant to explain a result or run a what-if. Built
for the Full-Stack AI Engineer take-home assignment.

**Live:** https://credy.menma.me (sign up with any email and password)

## What is built

| Brief | Status |
| --- | --- |
| Client details form | Done. Four short steps, validated in the browser and again in the API |
| Lender rules in the database | Done. Three lenders seeded; a lender is one row, no code change |
| Calculation in the back end | Done. Pure functions in the NestJS API; the web app does no maths |
| Reference test cases | Done. All nine rows as unit tests, plus edge cases |
| Results screen | Done. Side by side, best lender highlighted, breakdown table, works on a phone |
| Saved scenarios | Done. Save, list, reopen, edit, rename, recalculate, delete |
| AI assistant with tool calling | Done. Figures only come from the calculator tool |
| Docker, CI, live URL | Done. See below |
| Stretch: log every AI call | Done. Every reply is traced: each model call and tool run with inputs, outputs, tokens and timing, on admin pages at `/admin/traces`. No dollar cost |
| Extra: prompt management | Done. Versioned assistant prompt with one live version and rollback, at `/admin/prompt` |
| Stretch: admin screen to edit lenders | Done. Admins add lenders, change their rules and switch them off at `/admin/lenders`; saved scenarios then offer to recalculate |
| Stretch: evaluation set, PDF export | Not done |

### Admin pages (not visible to a normal account)

New accounts on the live site are normal users, so the sidebar's Admin
group (Lenders, and AI management with Traces and Prompt) is hidden and
`/admin/*` answers "not found". To see these pages, run the project with Docker
and use the "Make yourself admin" command below. This is what they show:

**Lenders** (`/admin/lenders`): the rules table, with a form to add a
lender, change its rules or switch it off. A change applies to the next
calculation, and saved scenarios then show "Rules changed" and offer to
recalculate.

**A trace** (`/admin/traces/:id`): one assistant reply, with each model
call and tool run in order, its tokens and timing. Each step opens to show
its input and output.

![A trace: question, answer and the three steps behind it](docs/trace.jpg)

**The assistant prompt** (`/admin/prompt`): saved versions on the left,
the editor on the right. Saving adds a version; any version can be made
live or rolled back to.

![The prompt page showing the built-in prompt as live](docs/prompt.jpg)

## Layout

```
apps/web          Next.js 16 app (React 19, Tailwind 3, shadcn/ui)
apps/api          NestJS 12 REST API: calculator, scenarios, assistant
packages/db       Prisma schema, migrations, seed and client (@credy/db)
packages/schemas  Zod schemas shared by the web app and the API (@credy/schemas)
packages/auth     better-auth settings shared by both (@credy/auth)
```

One `.env` at the repo root is read by `apps/web`, `apps/api` and `packages/db`.

## Run with Docker

Needs only Docker. Builds and starts the database, the API and the web app:

```bash
cp .env.example .env      # then set BETTER_AUTH_SECRET (openssl rand -base64 32)
docker compose up --build
```

Open http://localhost:3000 and sign up. The assistant needs `LLM_API_KEY`,
`LLM_BASE_URL` and `LLM_MODEL` in `.env`; without them everything else works.

| Service | What it is |
| --- | --- |
| `db` | PostgreSQL 17, data in a named volume |
| `migrate` | Runs once: applies the migrations, adds the three lenders, exits |
| `api` | The NestJS API. No published port: only the web app reaches it |
| `web` | The Next.js app on port 3000 (`CREDY_WEB_PORT` to change) |

- **Start order:** `api` waits for `migrate` to finish; `web` waits for the
  API's health check.
- **One `Dockerfile`, three targets.** A shared build stage installs and
  compiles everything; `api` and `web` copy out only what they run.
- **Small images:** `web` uses Next.js's standalone output (about 240 MB).
  `api` is traced the same way by `apps/api/scripts/trace.mjs`, which
  copies only the files `dist/main.js` loads (about 190 MB, against
  1.5 GB for a plain production install).
- **Both run as the `node` user**, not root. `.env` is never copied into
  an image; secrets are given to the containers when they start.
- **Fixed at build time:** `NEXT_PUBLIC_APP_URL` and the API address are
  compiled into the web app. To serve it on another address, set
  `NEXT_PUBLIC_APP_URL` in `.env` and rebuild.
- **Make yourself admin:**
  `docker compose run --rm migrate pnpm db:make-admin you@example.com`

## Deployment

`docker-compose.deploy.yml` is the same stack for a server with a reverse
proxy in front. It publishes no ports and has no default passwords; the
variables it needs are listed at the top of the file.

Live at **https://credy.menma.me**, on a Dokploy server that builds from
this repo and routes HTTPS to `web`. Sign up to try it.

## CI

`.github/workflows/ci.yml` runs on every push to `main` and on pull
requests:

1. **check:** installs, applies the migrations to a Postgres service, then
   typecheck, lint, all tests and a full build. The assistant's tests use
   a fake model, so CI needs no API key.
2. **docker:** builds the three images with `docker compose build`.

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

## Design decisions and trade-offs

- **All maths lives in the API, in pure functions.**
  `apps/api/src/calculator/calculator.ts` has no database or framework in
  it, so the nine reference rows are plain unit tests. The REST endpoint
  and the assistant's tool call the same service, so they cannot disagree.
- **A lender is data, not code.** Rules are one row per lender. Adding a
  fourth lender needs no deploy. The cost is that a rule the table has no
  column for (say, a different rental share by property type) needs a
  migration.
- **One set of validation rules.** `packages/schemas` is used by the form,
  the API and the assistant's tool, whose parameters are generated from the
  same schema. The cost is a build step for the shared package.
- **The browser never talks to the API directly.** It calls
  `/api/backend/*` on the web app, which forwards to the API. Same origin,
  so the session cookie just works and there is no CORS setup. The cost is
  one extra hop per request.
- **Both servers read the same session.** The API validates the cookie the
  web app sets, with shared better-auth settings. Sessions are cached in
  the cookie for 5 minutes, so a sign-out or role change can take that
  long to reach the API.
- **A saved scenario keeps its result.** Reopening shows the figures the
  broker saw, with the date. If any lender's rules changed since, it says
  so and offers to recalculate, instead of silently showing new numbers.
- **The model never does arithmetic.** The system prompt forbids it and the
  only source of figures is the calculator tool. A what-if is the tool run
  again with changed details. This is an instruction plus a design, not a
  hard guarantee: nothing checks the reply's numbers against the tool
  results (see known gaps).
- **The model is behind a small interface** (`Llm`, one turn in, text and
  tool calls out). Any OpenAI-compatible provider works; the tests use a
  fake, so CI needs no key and the agent loop is tested deterministically.
- **Conversations are stored on the server and the browser sends only the
  new message**, so it cannot rewrite history or inject a fake tool result.
  The client on screen is sent as validated numbers, never free text.
- **Follow-ups get the last two tool results back**, so the model explains
  from real figures. Older ones are dropped to keep the context small.
- **Tests run against a real PostgreSQL**, not mocks, so migrations and
  queries are covered. The cost is that the tests need the database up.
- **Small images by tracing.** The API image holds only the files it
  loads (190 MB instead of 1.5 GB). The cost is one more build script.

## Assumptions where the brief was unclear

- **Ties for "the lender that offers the most".** Case 2 gives A and C the
  same $935,000. I break the tie by the lower interest rate, and mark the
  runner-up "2nd best".
- **Equal limits.** When the servicing and DTI limits are equal, servicing
  is named as the limit applied, matching the brief's $0 cases.
- **Debts already over the DTI cap.** The DTI limit is reported as $0, not
  a negative number, and DTI is named as the limit applied.
- **Rounding.** Amounts are rounded to the cent only in the output, never
  between steps. Maximum borrowing is rounded down to $1,000 as the brief
  says.
- **Loan term.** 1 to 40 whole years, default 30.
- **Who can see what.** Scenarios and conversations are private to the
  user who made them. Lender rules are visible to every signed-in user.
- **"Edit" a scenario** means changing the client's details and saving,
  which recalculates. Renaming alone does not recalculate.
- **Scope of the assistant.** It may state which lender lends the most or
  has the lowest rate, because that is a fact from the calculator. It
  declines "should my client..." questions and anything unrelated.
- **The assistant is on every page**, as a bar at the bottom that opens a
  side panel, not only beside the results. On the results screen it knows
  the client on screen.

## Known gaps and what I would do next

- **The assistant limit is per user, not per site.** Each user gets
  `ASSISTANT_DAILY_LIMIT` messages a day (50 by default, counted in the
  database so deleting a chat does not give them back). Sign-up is still
  open, so many accounts could still add up. Next: a site-wide daily cap
  or email verification.
- **Replies are not checked against tool results.** A model could still
  misquote a figure. Next: the evaluation set from the stretch goals, and
  a check that every dollar amount in a reply appears in a tool result.
- **Traces have no cost, and are kept forever.** Token counts are
  recorded but not turned into dollars. Next: a price per model and a
  retention period.
- **A prompt change is not tested before it goes live.** An admin can make
  any version live at once. Next: run the evaluation set against a
  version first, and compare versions by their traces.
- **Lender edits have no history.** An admin's change replaces the rules
  at once and nothing records who changed what. Lenders cannot be deleted,
  only switched off, because saved results name them. Next: keep each
  change as a version, as the prompt does.
- **No browser tests.** The API has unit and end-to-end tests (157) and
  the web app has unit tests for its helpers (53), but nothing drives the
  screens. The assistant's Stop button is untested.
- **On a phone the breakdown table scrolls sideways** to show the second
  and third lender; the step names stay pinned.
- **No email verification or password reset.**
- **Web auth tests share a rate limit.** Running the suite several times
  within a minute fails with 429.
- **The model's context is the latest 40 messages**; long conversations
  lose their start.

## How I used AI tools

I built this with Claude Code, starting from my own Next.js starter.

- **What it wrote:** most of the code, tests and this README's reference
  sections, one feature at a time, each as its own commit.
- **What I decided and changed:** the step-by-step form in place of one
  long form; breaking ties by interest rate and marking a second best;
  keeping a scenario's saved result and offering to recalculate when
  lender rules change; using MiniMax through the OpenAI API; the floating
  assistant bar that opens a side panel; storing every tool call for a
  future log screen and passing the last two back to the model.
- **What I threw away:** the saved scenarios as a table, then as cards
  (now a row list); a date column and an arrow on those rows; lender
  badges on the form; a separate assistant page; an API-key plugin for
  test auth, which was more machinery than signing a test user up.
- **Where it was wrong and I caught it:** two lenders were both marked
  "best" on a tie; two UI attempts that I rejected on sight; a first
  Docker image of 1.5 GB.

# Reference

The rest of this file documents each part in detail.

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

`packages/db/prisma/schema.prisma` has nine tables: `user`, `session`,
`account` and `verification` (owned by better-auth, with the admin plugin's
role and ban columns), `rate_limit` (backs
better-auth's rate limiter), `lender`, `scenario`, `conversation` and
`chat_message`. Add your own models to the same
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
  `saveLenderSchema` adds `active` for the admin form; `adminLenderSchema`
  is what admins get back (`active`, `updatedAt`).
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
- `GET /lenders`: the active lenders and their rules, sorted by name.
- Admins only (403 for anyone else), body checked by `saveLenderSchema`:
  - `GET /admin/lenders`: every lender, inactive ones too.
  - `POST /admin/lenders`: add a lender. 409 if the name is taken.
  - `PUT /admin/lenders/:id`: replace a lender's rules or switch it on or
    off. 404 if unknown, 409 if the name is taken or it is the last active
    lender. Saving with no change does not touch `updatedAt`, so saved
    scenarios are not marked out of date for nothing.
  - There is no delete. An inactive lender (`lender.active = false`) is
    left out of calculations and of the assistant's `get_lender_rules`.
- `src/config/env.ts` validates environment variables at startup.
- `src/prisma/prisma.module.ts` makes `PrismaClient` injectable in any module.
- `GET /me`: the signed-in user, as the API sees them.
- Every route needs a signed-in user unless marked `@Public()` (only
  `/health` is). See "API authentication" below.
- No CORS: browsers reach the API through the web app's proxy.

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
  $935,000). The tie is broken by the lower interest rate, so A is best and
  C is second. Several lenders are best only when amount and rate both tie.
  Nobody is best when every lender offers $0. The tie-break is my choice;
  the brief does not give one.
- Amounts are JavaScript numbers, rounded to the cent only in the output,
  never between steps.

`POST /borrowing-power` (`borrowing-power.controller.ts`) is the endpoint.

- Body: the client details, checked with `clientInputsSchema`, the same
  schema the web form uses. `loanTermYears` defaults to 30. Unknown fields
  are dropped.
- 200: `{ results, bestLenderIds }`, one result per lender, best first.
- 400: `{ message: "Validation failed", errors: [{ field, message }] }`,
  listing every problem at once. `src/common/zod-validation.pipe.ts` does
  this for any zod schema.
- 401 when not signed in.

Tests: `*.spec.ts` are unit tests, `test/*.e2e-spec.ts` boot the app against
the real database.

`@credy/db` is compiled to `packages/db/dist` on install. After changing
`schema.prisma`, `pnpm db:migrate` then `pnpm db:generate`.

### Scenarios

A scenario is a client's details saved under a name, with the result at
the time. `apps/api/src/scenarios/`, table `scenario`.

| Route | Does |
| --- | --- |
| `GET /scenarios` | The caller's scenarios, most recently calculated first |
| `GET /scenarios/:id` | One scenario |
| `POST /scenarios` | Save `{ name, inputs }`; the API calculates the result |
| `PUT /scenarios/:id` | Replace name and inputs; recalculates |
| `PATCH /scenarios/:id` | Rename only; the stored result is untouched |
| `POST /scenarios/:id/recalculate` | Recalculate with the current lender rules |
| `DELETE /scenarios/:id` | Delete (204) |

- **Private:** every query filters by the signed-in user's id. Someone
  else's scenario answers 404, the same as one that does not exist.
- **The browser never sends a result.** It sends the inputs and the API
  works the result out, so a stored figure always comes from the calculator.
- **Saved results do not move.** The result is stored (JSON) with
  `calculatedAt`. Opening a scenario shows that stored result even if a
  lender's rules changed since.
- **`lendersChanged`:** each scenario comes back with this flag. It is true
  when a lender was edited after `calculatedAt`, or the set of active
  lenders differs from the ones in the stored result (one added, switched
  off or switched back on). The
  web app then offers Recalculate. `lenders-changed.ts`, unit tested.
- Inputs and result are JSON columns, parsed with the zod schemas on the
  way out. A separate column per input would only pay off if scenarios
  were searched by those values, which they are not.

### Assistant (chat)

`POST /chat` answers a conversation with a language model that can run
the calculator. `apps/api/src/chat/`.

- **Model:** called through the OpenAI chat completions API with the
  `openai` SDK, so any compatible provider works. It is set with
  `LLM_API_KEY`, `LLM_BASE_URL` and `LLM_MODEL` (developed against
  MiniMax). Without them the API still runs and `/chat` answers 503.
- **Traces:** every reply is recorded as a trace: one row for the reply
  (question, answer shown, status, model, token totals, duration) and one
  observation per step, in order: each model call (messages sent, output,
  tokens, time to first text) and each tool run (arguments, result). The
  model is the same as Langfuse's trace / generation / span, cut down to
  two Postgres tables. `TraceRecorder` collects the steps in memory and
  `TracesService` stores them in one write when the reply ends, so tracing
  adds no database work while streaming, and a trace that cannot be stored
  is logged and dropped, never an error for the broker. Admins read them
  at `/admin/traces` (`GET /admin/traces`, `GET /admin/traces/:id`,
  admin-only: traces hold every user's prompts and client figures). A
  trace outlives its chat: deleting the conversation only unlinks it.
- **Prompt versions:** the assistant's instructions are versioned the way
  Langfuse does it, cut down to one table. A saved version is never
  edited; a change is a new row with the next number and an optional note,
  and exactly one version is live. Admins edit, save and switch versions
  at `/admin/prompt` (`GET /admin/prompt`, `POST /admin/prompt/versions`,
  `PUT /admin/prompt/live`). Version 0 is the prompt in the code
  (`system-prompt.ts`): it is used when nothing else is live or the table
  cannot be read, so a bad edit is undone by making it live again. The
  section about the client on screen is added in code after the stored
  text, so an edit cannot remove it. Each trace records which version
  answered.
- **Daily limit:** each user may send `ASSISTANT_DAILY_LIMIT` messages
  per UTC day (default 50, 0 turns it off). `usage.service.ts` counts them
  in the `assistant_usage` table with one atomic upsert, before the
  question is stored or the model is called; past the limit `/chat`
  answers 429 and the panel shows the message.
- **One seam:** `llm.ts` defines a small `Llm` interface: one model turn
  in, text and tool calls out. `OpenAiLlm` implements it, including
  putting together tool calls that arrive in pieces. Tests inject a fake,
  so they need no key or network.
- **Tools** (`tools.ts`):
  - `calculate_borrowing_power` runs `CalculatorService`, the same code as
    the Calculate button. Its parameters are generated from
    `clientInputsSchema`, and the model's arguments are validated with
    that schema before anything runs.
  - `get_lender_rules` returns each lender's rules from the database.
- **The model never does the maths.** The system prompt
  (`system-prompt.ts`) explains how Credy calculates and says every
  amount, limit and repayment must come from the tool. A what-if is the
  tool run again with changed details.
- **Agent loop** (`chat.service.ts`): ask the model; if it asks for tools,
  run them, add the results to the conversation and ask again; stop when
  it answers. At most 6 model turns per reply.
- **Bad tool calls do not crash the reply.** Invalid details, arguments
  that are not JSON, or a tool that does not exist go back to the model
  as the tool's answer, so it can correct itself or ask the broker.
- **Request:** `{ message, conversationId?, client?, scenarioId? }`. The
  browser sends only the new message. Earlier turns are loaded from the
  database, so the browser cannot rewrite what was said, send a system
  prompt or fake a tool result. `client` is the client on screen,
  validated with `clientInputsSchema` (numbers and one enum, no free
  text), and is added to the system prompt.
- **Response:** server-sent events: `conversation` (its id and title,
  always first), `delta` (text), `tool` (a tool started, finished or
  failed), then one `done` or `error`. If the browser disconnects, the
  model request is cancelled.
- **Scope:** the system prompt tells the model to decline personal
  financial advice ("should my client buy this property?") and anything
  unrelated, and to say what it can do instead.
- **When the model is slow or down:** a request is given up after 60
  seconds, with one retry on a dropped connection. The browser gets a
  plain "could not answer, try again" message with a retry button; the
  calculator and scenarios do not depend on the model at all.
- **Keys:** the key is read only by the API and never sent to the
  browser. A provider error is logged as its status and message only,
  with the key removed if the provider echoes it (`safeLlmError`).

#### Chat history

Conversations are stored per user (`conversations.service.ts`).

| Route | What it does |
| --- | --- |
| `GET /conversations` | The caller's conversations, most recent first. `?scenarioId=` narrows to one scenario's. |
| `GET /conversations/:id` | One conversation with its messages. |
| `DELETE /conversations/:id` | Deletes it. 204. |

- **Private:** every query filters by the caller's user id. Someone
  else's conversation is a 404 on every route, including continuing it
  through `POST /chat`.
- **What is stored:** each question, and each reply as the broker saw it:
  the text and which tools ran.
- **Tool call records:** every tool call behind a reply is also stored in
  `chat_message.toolCalls`: the arguments the model sent, the result it
  was given, whether it succeeded and how long it took, including calls
  to tools that do not exist. This is for logs and audit; no route
  returns it yet.
- **Follow-ups see the last two tool calls:** the latest two successful
  calls are given back to the model with their results, so it explains
  from the real figures and not from its own summary. Older ones are
  left out to keep the context small. For a new what-if the prompt tells
  it to run the calculator again.
- **A reply is stored however it ends:** finished, failed half way, or
  stopped. "Try again" does not store the question twice.
- **Context limit:** the model is given the latest 40 messages.
- **Order:** messages have a `position` counter; `createdAt` alone can
  tie when a question and reply are stored in the same millisecond.
- **Scenarios:** a conversation started with a saved scenario on screen
  is linked to it. Deleting the scenario keeps the conversation and
  clears the link. A scenario id that is not the caller's is ignored.
- **Title:** the first question, cut at a word, at most 60 characters.

## Calculator page

`/calculator` collects the client details (section 1 of the brief) as a
4-step guided flow instead of one long form: Applicants, Income, Expenses,
then Loan with a review of every answer. Ten inputs in four topical steps
keeps each screen short without costing a broker ten clicks.

- **One form:** a single react-hook-form instance validated with
  `clientInputsSchema` from `@credy/schemas`, the same schema the API
  uses. "Next" checks only the current step's fields (`form.trigger`);
  Calculate checks everything and jumps to the first step with an error.
- **Inputs:** choice cards for single/couple, a − / + counter for
  dependants, money boxes that show `12,800` while the form holds `12800`
  (`src/lib/money.ts`, unit tested), and a slider with presets for the term.
- **Snapshot panel:** the answers so far, updating as you type. Sticky
  beside the form on wide screens, a collapsed bar under it on phones.
- **Keyboard:** each step focuses its first control and Enter moves on.
  Motion is turned off for people who ask their system for reduced motion.
- **State:** Zustand (`src/lib/store/scenario-store.ts`) holds the draft,
  the current step, and the last calculated inputs with their result, in
  memory only, so leaving the page and coming back resumes where you were.
- **Calculate:** a TanStack Query mutation posts the inputs to
  `POST /borrowing-power` through `src/lib/api.ts` and the `/api/backend`
  proxy. The response is parsed with `borrowingPowerSchema`. No borrowing
  maths runs in the browser. If the request fails, a message appears above
  the button and the answers are kept.
- **Results** (`results.tsx`) replace the form: one card per lender with
  the maximum borrowing, monthly repayment, rate and which limit applied,
  best first. The best is marked; a lender offering the same amount at a
  higher rate is marked "2nd best". Below, a table shows
  each lender's working (expenses used, rental income counted, card
  commitment, surplus, both limits). "Edit details" goes back to the
  review step with the answers kept; the old result stays stored until
  the next Calculate replaces it.
- **Saving:** "Save" on the results asks for a name and stores the
  scenario. `/scenarios` lists them as full-width rows (name, household,
  best offer), newest first. There is no date column; a row whose result
  is out of date says since when. A row opens the scenario; its menu has Rename and
  Delete. Search by name appears from six scenarios up. Rows, not cards
  or a table: every scenario has the same few fields and the task is
  finding a known client, and rows also stack cleanly on a phone. An opened
  scenario shows its saved result; after editing and recalculating, the
  button becomes "Save changes". If lender rules changed since the result
  was saved, a notice offers "Recalculate".
- Code is in `apps/web/src/app/_components/calculator/`; the steps and
  their fields are listed in `steps.ts`.

## Assistant

The assistant is on every dashboard page, not a page of its own, so a
client's figures stay on screen beside the conversation.

- **Prompt bar** (`assistant-bar.tsx`): floats at the bottom of the page.
  Sending a question opens the panel; "Open chat" brings a conversation
  back.
- **Side panel** (`assistant-panel.tsx`): docks on the right on wide
  screens and the page narrows to make room; on small screens it covers
  the page. It has New chat, Past conversations, Stop, Try again and
  Close (also Escape).
  Closing hides it without ending the conversation.
- Both are mounted once in `src/app/(dashboard)/layout.tsx`.
- **Client on screen:** once a client has been calculated, their details
  are sent with each question, the panel names them above the message
  box, and the suggested questions are about them.
- **Tool chips** (`tool-uses.tsx`): each reply shows which tools ran
  ("Ran the calculator"), so the broker can see where a figure came from.
- **Components:** `src/app/_components/prompt-kit/` holds the chat
  building blocks (scrolling container, message, prompt box, markdown)
  taken from [prompt-kit](https://www.prompt-kit.com) and trimmed: no code
  highlighting, no avatars, Tailwind 3 classes. Each file says what changed.
- **Streaming:** `streamChat` in `src/lib/api.ts` reads the response body
  as it arrives; `src/lib/sse.ts` splits it into events (unit tested,
  including events cut across network chunks).
- **History** (`conversation-history.tsx`): the list of past
  conversations, with the scenario each is about. Click one to open it;
  the bin asks once more before deleting.
- **Scenario chats:** opening a saved scenario brings back the latest
  conversation about it, or starts an empty one, so a chat about another
  client does not carry over.
- **State:** `src/lib/store/chat-store.ts` (Zustand) holds a copy of the
  conversation on screen and whether a reply is pending or streaming.
  The database is the source of truth; after a page reload the
  conversation is reopened from the history.
- Enter sends, Shift+Enter makes a new line. Replies render as markdown.

## Auth

Email + password only, configured in `apps/web/src/lib/auth.ts`. There is no
email verification, password reset, OAuth or captcha. Deleting an account
requires the current password.

### Roles

Every account is a normal user; an admin is the same account with access to
the pages under `/admin` on top (lenders, traces and the assistant prompt). Roles
come from better-auth's admin plugin, which adds `user.role` (`user` or
`admin`), puts it in the session and refuses a role sent at sign-up.

- Make the first admin with `pnpm db:make-admin <email>` after signing up.
  The role is cached in the session cookie for 5 minutes, so sign out and in
  again to see the change.
- `apps/web/src/app/(dashboard)/admin/layout.tsx` checks the role on the
  server for every admin page: signed-out visitors go to the sign-in popup,
  normal users get a 404. The sidebar's Admin group is only a convenience.
- `/admin/lenders` lists the lenders; a side sheet adds one or edits its
  rules, with the same zod schema the API checks (`lender-manager.tsx`,
  `lender-form.tsx`).
- The plugin also adds ban and impersonation columns and the
  `/api/auth/admin/*` endpoints (admins only). The app does not use them yet.

### API authentication

The web app signs users in; the NestJS API recognises the same session.

- `packages/auth` holds the better-auth options both sides must agree on
  (database, secret, session and cookie settings). The web app and the API
  each build a better-auth instance from them, so a cookie set by the web app
  verifies in the API. The API's instance mounts no auth routes.
- `apps/api/src/auth/session.guard.ts` is a global guard. It asks better-auth
  for the session behind the request's cookie (signature and expiry are
  checked there) and answers 401 without one. `@Public()` opens a route,
  `@AdminOnly()` restricts it to admins (403 otherwise), and
  `@CurrentUser()` hands the user to a handler.
- The browser never calls the API directly. It calls `/api/backend/...` on
  the web app, and `next.config.ts` forwards that to `API_URL`. Same origin
  means the cookie is sent along and CORS is not needed. `API_URL` is read
  when the web app is built.
- The API needs `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL` with the same
  values as the web app.
- Trade-off: better-auth keeps a signed copy of the session in a cookie for
  5 minutes to avoid a database query per request. A signed-out or demoted
  user can therefore still be accepted by the API for up to 5 minutes.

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
