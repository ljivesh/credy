# syntax=docker/dockerfile:1
#
# One file, three images, chosen with `--target`:
#   migrate  applies the database migrations and seeds the lenders, then exits
#   api      the NestJS API
#   web      the Next.js web app
# docker-compose.yml builds and runs all three.

FROM node:24-alpine AS base
# pnpm, at the version in package.json's `packageManager` field.
RUN corepack enable
WORKDIR /app

# ---- build: all dependencies, everything compiled -------------------------
FROM base AS build
# Download packages using only the lockfile, so this slow layer is reused
# until the lockfile changes. package.json is needed too: its
# `packageManager` field is what pins the pnpm version.
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm fetch
COPY . .
# Installs from the downloaded packages. The workspace packages build
# themselves here (their postinstall scripts), including `prisma generate`.
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile --offline
# The compiled API, plus only the files it loads, go to /out/api.
RUN pnpm --filter @credy/api build \
    && node apps/api/scripts/trace.mjs /out/api

# Next.js fixes these two at build time: the public URL is compiled into the
# browser code, and the API address into the /api/backend proxy rule.
ARG NEXT_PUBLIC_APP_URL=http://localhost:3000
ARG API_URL=http://api:4000
# The real secrets are only given to the running containers. The build
# skips the check that they are set, and gets a placeholder secret so
# better-auth does not log errors while Next.js loads the pages; the
# server reads the real one from the environment when it starts.
RUN SKIP_ENV_VALIDATION=1 NEXT_OUTPUT=standalone NEXT_TELEMETRY_DISABLED=1 \
    BETTER_AUTH_SECRET=build-time-placeholder-never-used-to-sign-anything \
    BETTER_AUTH_URL=$NEXT_PUBLIC_APP_URL \
    NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL API_URL=$API_URL \
    pnpm --filter @credy/web build

# ---- migrate: one-off job --------------------------------------------------
# Reuses the build stage: it has the Prisma CLI, the migrations and the seed.
FROM build AS migrate
# The seed only adds lenders that are missing; it never overwrites edits.
CMD ["sh", "-c", "pnpm db:deploy && pnpm db:seed"]

# ---- api -------------------------------------------------------------------
FROM base AS api
ENV NODE_ENV=production
# Already complete: the compiled code and exactly the packages it uses.
COPY --from=build /out/api ./
WORKDIR /app/apps/api
# Not root.
USER node
EXPOSE 4000
CMD ["node", "dist/main.js"]

# ---- web -------------------------------------------------------------------
FROM base AS web
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
# Next.js's "standalone" output: the server and only the files it needs.
COPY --from=build --chown=node:node /app/apps/web/.next/standalone ./
COPY --from=build --chown=node:node /app/apps/web/.next/static apps/web/.next/static
USER node
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
