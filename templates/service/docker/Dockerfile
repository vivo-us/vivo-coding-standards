# syntax=docker/dockerfile:1
#
# Exampleo. Builds from source; run from the repo root. Two images:
#
#   docker build -f docker/Dockerfile --target runtime -t exampleo .
#   docker build -f docker/Dockerfile --target migrate -t exampleo-migrate .
#
# runtime: the app, one image for every role: ROLE=all (default), api or
# worker. It carries the UI's build, which the server serves at the root, and
# no Prisma CLI.
#
# migrate: the Prisma CLI, the schema and the migrations; it runs
# `prisma migrate deploy` once per deploy (compose's `migrate` service, or the
# Helm chart's pre-upgrade Job).

# @ui-start
FROM node:26.15.1-alpine AS ui

WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
# The UI takes only types from the SDK, but npm links it as a workspace.
COPY packages/exampleo-sdk/package.json ./packages/exampleo-sdk/
COPY packages/exampleo-ui/package.json ./packages/exampleo-ui/

RUN --mount=type=cache,target=/root/.npm,sharing=shared \
    npm ci --workspace=exampleo-ui

COPY packages/exampleo-ui ./packages/exampleo-ui

RUN npm run build -w exampleo-ui
# @ui-end

FROM node:26.15.1-alpine AS build

WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/exampleo-sdk/package.json ./packages/exampleo-sdk/
COPY packages/exampleo/package.json ./packages/exampleo/
COPY packages/exampleo/prisma.config.ts ./packages/exampleo/
COPY packages/exampleo/prisma ./packages/exampleo/prisma/

RUN --mount=type=cache,target=/root/.npm,sharing=shared \
    npm ci --workspace=exampleo --workspace=@exampleo-io/sdk

RUN cd packages/exampleo && npx prisma generate

# The server resolves @exampleo-io/sdk from its dist, so the SDK builds first.
COPY packages/exampleo-sdk/tsconfig.json packages/exampleo-sdk/tsconfig.build.json ./packages/exampleo-sdk/
COPY packages/exampleo-sdk/src ./packages/exampleo-sdk/src
RUN npx tsc -p packages/exampleo-sdk/tsconfig.build.json

COPY packages/exampleo/tsconfig.json packages/exampleo/tsconfig.build.json ./packages/exampleo/
COPY packages/exampleo/src ./packages/exampleo/src
RUN npx tsc -p packages/exampleo/tsconfig.build.json

FROM node:26.15.1-alpine AS migrate

WORKDIR /app

COPY package.json package-lock.json ./
COPY packages/exampleo-sdk/package.json ./packages/exampleo-sdk/
COPY packages/exampleo/package.json ./packages/exampleo/

# The Prisma CLI is a dev dependency, but also an optional peer of
# @prisma/client, so a production install still brings it, at its locked
# version. The check fails the build if that ever stops being true.
RUN --mount=type=cache,target=/root/.npm,sharing=shared \
    npm ci --workspace=exampleo --omit=dev && \
    cd packages/exampleo && npx --no-install prisma --version

COPY packages/exampleo/prisma.config.ts ./packages/exampleo/
COPY packages/exampleo/prisma/schema.prisma ./packages/exampleo/prisma/
COPY packages/exampleo/prisma/migrations ./packages/exampleo/prisma/migrations/

RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001 -G nodejs

USER nodejs

WORKDIR /app/packages/exampleo

ENV NPM_CONFIG_UPDATE_NOTIFIER=false

CMD ["npx", "--no-install", "prisma", "migrate", "deploy"]

FROM node:26.15.1-alpine AS runtime

WORKDIR /app

# dumb-init forwards signals, so SIGTERM starts the graceful shutdown.
RUN apk add --no-cache dumb-init

COPY package.json package-lock.json ./
COPY packages/exampleo-sdk/package.json ./packages/exampleo-sdk/
COPY packages/exampleo/package.json ./packages/exampleo/

# --omit=optional too: the Prisma CLI is an optional peer of @prisma/client,
# which --omit=dev alone still installs. It lives in the migrate image.
RUN --mount=type=cache,target=/root/.npm,sharing=shared \
    npm ci --workspace=exampleo --workspace=@exampleo-io/sdk --omit=dev --omit=optional

COPY --from=build /app/packages/exampleo/prisma/generated ./packages/exampleo/prisma/generated
COPY --from=build /app/packages/exampleo-sdk/dist ./packages/exampleo-sdk/dist
COPY --from=build /app/packages/exampleo/dist ./packages/exampleo/dist
# @ui-start
# UI_DIST_PATH's default: the UI's build beside the server, as in the repo.
COPY --from=ui /app/packages/exampleo-ui/dist ./packages/exampleo-ui/dist
# @ui-end

RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001 -G nodejs

USER nodejs

WORKDIR /app/packages/exampleo

# Production unless overridden: JSON logs and the production checks in env.ts.
ENV NODE_ENV=production
# OpenTelemetry loads before any app code; it does nothing without an OTLP endpoint.
ENV NODE_OPTIONS="--import ./dist/telemetry/register.js"

# A worker answers its probes on WORKER_HEALTH_PORT.
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD if [ "$ROLE" = "worker" ]; then port="${WORKER_HEALTH_PORT:-4042}"; \
      else port="${PORT:-4041}"; fi; \
      wget --quiet --tries=1 --spider "http://localhost:$port/health/ready" || exit 1

EXPOSE 4041 4042

ENTRYPOINT ["dumb-init", "--"]

CMD ["node", "dist/index.js"]
