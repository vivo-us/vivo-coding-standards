# syntax=docker/dockerfile:1
#
# Exampleo. Builds from source; run from the repo root:
#
#   docker build -f docker/Dockerfile -t exampleo .
#
# One image for every role: ROLE=all (default), api or worker. The same image
# runs ./migrate.sh as the migrate step (compose's `migrate` service, or the
# Helm chart's pre-upgrade Job). It carries the UI's build, which the server
# serves at the root.

# @ui-start
FROM node:26-alpine AS ui

WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/exampleo-ui/package.json ./packages/exampleo-ui/

RUN --mount=type=cache,target=/root/.npm,sharing=shared \
    npm ci --workspace=exampleo-ui

COPY packages/exampleo-ui ./packages/exampleo-ui
# The UI's API docs page reads the server's bundled spec.
COPY packages/exampleo/openapi ./packages/exampleo/openapi

RUN npm run build -w exampleo-ui
# @ui-end

FROM node:26-alpine AS build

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

FROM node:26-alpine AS runtime

WORKDIR /app

# dumb-init forwards signals, so SIGTERM starts the graceful shutdown.
RUN apk add --no-cache dumb-init

COPY package.json package-lock.json ./
COPY packages/exampleo-sdk/package.json ./packages/exampleo-sdk/
COPY packages/exampleo/package.json ./packages/exampleo/
COPY packages/exampleo/prisma.config.ts ./packages/exampleo/
COPY packages/exampleo/prisma ./packages/exampleo/prisma/

RUN --mount=type=cache,target=/root/.npm,sharing=shared \
    npm ci --workspace=exampleo --workspace=@exampleo-io/sdk --omit=dev

RUN cd packages/exampleo && npx prisma generate

COPY --from=build /app/packages/exampleo-sdk/dist ./packages/exampleo-sdk/dist
COPY --from=build /app/packages/exampleo/dist ./packages/exampleo/dist
# @ui-start
# UI_DIST_PATH's default: the UI's build beside the server, as in the repo.
COPY --from=ui /app/packages/exampleo-ui/dist ./packages/exampleo-ui/dist
# @ui-end

COPY docker/migrate.sh ./packages/exampleo/

RUN chmod +x packages/exampleo/migrate.sh && \
    addgroup -g 1001 -S nodejs && \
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
