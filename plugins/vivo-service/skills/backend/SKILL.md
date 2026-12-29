---
name: backend
description: "Back end: Section 5. Backend patterns for this service — one Express/Prisma/Postgres service on Tereo. Use when creating or changing routes, controllers, Zod validation, error handling, db functions, Prisma models or migrations, permissions or event types, transactions, env vars, logging, outbound HTTP, Redis, caches, jobs, websockets, health and shutdown, or the Docker image."
paths:
  - packages/*/src/**
  - packages/*/prisma/**
  - packages/*/openapi/**
---

# Backend Patterns

A VIVO service is **one service** (`packages/<service>`) with **one Postgres database**, a schema per
area and no `public` schema. An area is one top-level folder under `routes/v1/`; the tables its
routes own live in its schema. Areas share one Express app, one `db` object and one env schema;
nothing calls another area over HTTP. Sign-in, permissions, audit, webhooks, files and
notifications are **Tereo's**, reached through `@tereo-io/sdk`. Outbound HTTP to third-party APIs
goes through `@dianemo/core`. The rules are standards section 5; this skill is how to follow them.

**Worked example**: the service template in the
[VIVO coding standards](https://github.com/vivo-us/vivo-coding-standards) repository,
`templates/service/packages/exampleo/`. Every file named below exists there; read it before writing
your own. Paths below are relative to `packages/<service>/`.

The package, its ports, its Postgres schemas and its areas are in the repository's `CLAUDE.md`
(_Project overview_ and _Layout_).

## Package Layout

```
packages/<service>/
├── prisma/schema.prisma        # The one schema; client generated to prisma/generated/client
├── openapi/                    # One spec for the service (`openapi` skill)
├── docs/                       # <area>.md, configuration.md, errors.md (`docs` skill)
├── tereo-provisioning.json     # Generated from src/definitions/; commit both
└── src/
    ├── preload.ts              # Loads .env; the FIRST import of every entry point
    ├── env.ts                  # The one Zod env schema; `import env from "./env.js"`
    ├── app.ts / worker.ts / index.ts   # Express app, background work, entry (ROLE=all|api|worker)
    ├── telemetry/              # OpenTelemetry, loaded with node --import
    ├── definitions/            # The Tereo declaration: PERMISSIONS, roles, event types
    ├── middleware/             # auth.ts (requireAuth, requirePermission, callerOf), rateLimit, idempotency, uriLength
    ├── routes/                 # Mirrors the URL (`routes` skill)
    ├── websocket/              # socket.io on /ws: handshake auth, rooms, caps, re-checks
    ├── jobs/                   # Worker jobs, scheduled in worker.ts
    ├── utils/
    │   ├── db/<table>.ts       # Prisma calls, one file per table; db/index.ts = the one `db`
    │   ├── errors.ts  prismaErrors.ts  validateReq.ts  requestId.ts  logger.ts
    │   ├── transaction.ts  outbox.ts  tereo.ts  realtime.ts   # `outbox` skill
    │   ├── redis.ts  httpServer.ts  health.ts  lifecycle.ts
    │   └── cursor.ts  etag.ts  encryption.ts  ssrfGuard.ts  boundedCache.ts  cacheBroadcast.ts  partitions.ts
    └── tests/                  # Mirrors src/ (`service-test` skill)
```

## Entry Files and `ROLE` (5.1)

- `preload.ts` is the first import of `index.ts`, the CLI, scripts and the tests' setup.
- `app.ts` builds the Express app without listening. Order: `trust proxy` → `requestId` →
  `uriLength` → `helmet()` → `cors({ origin: env.CORS_ORIGINS })` → `routes` → catch-all
  `NotFoundError` → `errorHandler` (`templates/service/packages/exampleo/src/app.ts`).
- `index.ts` starts by `ROLE`: `api` serves HTTP and sockets, `worker` runs jobs and answers
  `/health/live` and `/health/ready` on `WORKER_HEALTH_PORT`, `all` does both. One image runs all
  three. A service with no background work has `worker.ts` too.

## Validation

- Always Zod, from `schemas.ts`: `validateBody(schema, req)`, `validateParams`, `validateQuery`
  (`utils/validateReq.ts`). They throw `ValidationError`: 400 `invalid_request` with
  `issues: [{ path, message }]`, one per failed field.
- Request bodies are `z.strictObject` so an unknown field is a 400, not silently dropped (5.3).
- The template's ids are UUIDv7: param schemas use `z.guid()` (`z.uuid()` refuses ids outside RFC 9562's variants).
- Query flags parse booleans with `z.enum(["true","false"]).transform(v => v === "true")`, never
  `z.coerce.boolean()` (which reads `"false"` as true).

## API Conventions (5.15)

- **Standard protocols** (5.15): an endpoint that implements a published protocol (OAuth 2.0 and
  OpenID Connect, SCIM 2.0 and the like) follows that specification where it differs from this
  section or 5.13: its error body, status codes, pagination, conditional requests and idempotency.
  It returns `X-Request-Id` too. Its OpenAPI operation names the RFC, and the convention tests
  (`errorCodes`, idempotency, pagination) list it as an exception by path, with the RFC as the
  reason.
- **Errors**: throw the classes in `utils/errors.ts`, never `res.status(…).json(…)`. The body is
  `{ error, error_description, issues?, request_id }`; `error` is a snake_case code clients branch
  on. Classes: `ValidationError` 400 · `BadRequestError(code, msg)` 400 · `UnauthorizedError` 401 ·
  `ForbiddenError` 403 · `NotFoundError` 404 · `ConflictError(msg, code?)` 409 ·
  `PreconditionFailedError` 412 · `PayloadTooLargeError` 413 · `UriTooLongError` 414 ·
  `TooManyRequestsError` 429 · `QueryTimeoutError` / `ServiceUnavailableError` 503.
- A **new error code** goes in `docs/errors.md` and the operation's OpenAPI responses;
  `tests/conventions/errorCodes.unit.test.ts` fails on a code missing from `errors.md`.
- **404 hides what the caller may not see**: a row in another organization is `not_found`.
- `errorHandler` maps body-parser errors (413 for an over-limit body), then database errors
  through `utils/prismaErrors.ts` (unique violation → 409, missing row → 404, statement timeout →
  503 `query_timeout`, Postgres unreachable → 503 `temporarily_unavailable`), then a Redis command
  that got no answer (503 `temporarily_unavailable`); anything else is a 500 `server_error` that
  leaks nothing.
- **Pagination** is by cursor (standards 5.15), through `utils/cursor.ts`. Declare a list once with
  `defineList({ sortFields, defaultSort, filters })` (sort name → Prisma field; filter name →
  operators and value schema). Its `schema(extra)` is the endpoint's query schema (`limit` 1–200,
  default 50; `cursor`; `sort`; `sortDir`; the `filter[…]` keys, parsed by `utils/filters.ts` into
  `filterWhere`; and `extra`, the endpoint's own parameters such as `includeArchived`); hand its
  `window(req, query)` to the `db` function (keyset `where`, `orderBy` with `id` ascending as the
  tie-breaker, `take: limit + 1`), with the organization filter spread last; answer
  `page(req, query, rows, format, total)`: `{ data, hasMore, limit, nextCursor, prevCursor }`,
  plus `total` when asked. A `prevCursor` is read in reverse order and `page` puts the rows back.
  A list offers `includeTotal` with `defineList({ …, total: true })`; the controller runs the `db`
  count over the window's `countWhere` beside the page (`Promise.all`) only when
  `query.includeTotal`. Leave `total` off for a list too big to count on request. Cursors are signed
  with `CURSOR_KEYS` / `CURSOR_KEY_ID` and bound to the request path, the sort and the filters
  (every other parameter but `limit` and `includeTotal`); anything else is 400 `invalid_cursor`. Filters use only the
  standard's operators (`equals`, `in`, `contains`, `startsWith`, `endsWith`, `gt`, `gte`, `lt`,
  `lte`); allow on each field only the operators it needs. `contains`, `startsWith` and `endsWith`
  ignore case and match `%`, `_` and `\` literally. A field, operator or value of the wrong type the
  list doesn't allow is 400 `invalid_request`, and so is `includeTotal=true` on a list that doesn't
  offer it. Limits: a value at most 500 characters, `in` at most 100 values, a filter at most 20
  clauses. A filter that isn't a column of the row
  (a related row, a derived condition) gives `toWhere`, which turns the parsed condition into its
  `where` (`changedBy` on projects). A new sort field gets an index on
  (scope column, field, `id`). No offsets or page numbers.
- **Request IDs**: `utils/requestId.ts` keeps a well-formed `X-Request-Id` or makes one, returns it
  on every response, puts it on every log line and in every error body.
- **Limits**: an explicit JSON body limit on every area mount (100 KB unless a route needs more);
  413 above it, 414 for an over-long URL (`middleware/uriLength.ts`), both in the error shape.
- **Conditional requests**: a resource's `GET` and writes answer with an `ETag`
  (`utils/etag.ts`); updates take `If-Match` and answer 412 when the row changed (a service may require it: 428 when missing, said in its docs). Lock the row
  (`SELECT … FOR UPDATE`) before checking, so the check still holds when the write lands
  (`lockForWrite` in `routes/v1/projects/project/controllers.ts`).
- **Idempotency**: `POST` routes take `Idempotency-Key` (`middleware/idempotency.ts`); the key and
  response are stored with an expiry so a retry on any pod gets the same answer. Unauthenticated `POST`s
  with a one-time secret in the body (setup, password reset, email verification, shared-link unlock)
  are exempt, listed per operation in the OpenAPI and the idempotency test (5.13).
- **Rate limits** are counted in Redis (`middleware/rateLimit.ts`): one budget across pods.

## Authentication, Organizations and Access (5.7)

- Callers sign in through Tereo. `requireAuth` (`middleware/auth.ts`, on `@tereo-io/sdk`'s
  `auth.requireAuth`) verifies the token and sets the caller; controllers read it with
  `callerOf(req)`. It is mounted **once**: on `/v1` when there are no public routes, otherwise on
  the highest router that covers no public route (`routes` skill). Never per route.
- `requirePermission(PERMISSIONS.…)` goes on **every protected route**; a route whose access depends
  on the resource may authorize in its controller if the OpenAPI names the permission or grant in
  **Required permissions** and a convention test lists it with the reason (5.7). Levels are
  `read < write < archive < delete < admin`, each including the ones before it; a service declares
  only the levels it uses, named `<service>.<area>.<level>`. These five are the only levels: an
  action that seems to need its own permission (export, private reads) gets the level it belongs
  to, or its own area.
- The organization comes from the **token**, never a header, query parameter or body (5.7). Every query on organization-owned rows
  puts `organizationId` in its `where`; a row from another organization is a 404.
- Recommended: finer access rules (ownership, grants, visibility) live in one place and are called from route
  middleware or controllers, never re-implemented inline.
- Permissions, roles, event types and clients are declared in `src/definitions/` and written to
  the provisioning document (`npm run tereo:provisioning`); commit both. Nothing is created over HTTP.
- MCP tools are served through `@tereo-io/mcp`, each gated by a Tereo permission.

Where `requireAuth` is mounted is in `src/routes/v1/index.ts`; where finer access rules live is in
`CLAUDE.md`'s _Key conventions_.

## Database Layer (5.4)

- Prisma calls live in `utils/db/<table>.ts`, one file per table (or per closely related table family), gathered into one default export
  by `utils/db/index.ts`: `db.projects.findInOrganization(id, orgId)`. Code outside `utils/db/`
  never calls Prisma.
- The template's pattern: every write function takes an optional `tx?: Prisma.TransactionClient`
  (`tx ?? prisma`).
- **Transactions open in controllers**, through `withTransaction(async (tx) => …)` from
  `utils/transaction.ts`; nothing outside `utils/` calls `$transaction`. Audit and events go on
  that `tx` (`outbox` skill).
- **No network call inside a transaction** (Tereo, an HTTP API, a Redis publish): the round trip
  holds row locks and a connection. `utils/tereo.ts` refuses Tereo calls made inside one.
- **Raw SQL** names the schema on every table: `"<schema>"."projects"`, `"core"."core_outbox"`.
- **Statement timeout**: every connection gets `statement_timeout` (30 s default,
  `DB_STATEMENT_TIMEOUT_MS`, in `utils/db/prisma.ts`). Known-long work raises it for its own
  transaction with `withStatementTimeout` (`SET LOCAL`); nothing turns it off.

## Prisma Conventions and Migrations (5.5, 5.6)

- One `prisma/schema.prisma`; every model and enum carries `@@schema("<schema>")`.
- `id String @id @default(uuid(7)) @db.Uuid`; camelCase fields with `@map("snake_case")`,
  `@@map("table_name")`; `createdAt @default(now())`, `updatedAt @updatedAt`, both mapped.
- **Actors**: every mutation records who made it (`createdBy`, `updatedBy`, `userId`, …), a Tereo
  user id: a person, a client's service account, or the service's system user for background work.
  In an app service it is a `@db.Uuid` without a foreign key (users live in Tereo).
- **Archive, don't delete** (5.6): a row other rows or audit entries refer to gets
  `archivedAt DateTime? @map("archived_at")` + `@@index([archivedAt])`, and changes to archived
  rows are refused (409 `resource_archived`). Users and organizations are
  deactivated or archived, never deleted.
- Migrations: `npm run db:migrate -- --name <name>` (`prisma migrate dev --create-only`), review
  the SQL, then `npm run db:migrate:deploy`. Append raw SQL only for range partitioning,
  partial/opclass/GIN indexes and CHECK constraints, or an idempotent hand-written data migration
  (backfill, rename of stored values) with a comment saying what it does. On a partitioned table delete only the
  PK-reset statement Prisma emits (`prisma/migrations/*_init/migration.sql` partitions
  `project_activity`).

## Outbound HTTP (5.9, 5.16)

- Every call to a third-party API goes through `@dianemo/core` (rate limits, retries). Integrations
  with a specific vendor belong in dianemo-plugins, one package per vendor, never in the service.
  Protocol clients (OIDC, SMTP) and webhook delivery don't use it, but go through the SSRF
  guard.
- A request to a **URL a user supplied** goes through the SSRF guard (`utils/ssrfGuard.ts`): it
  refuses private, loopback, link-local and metadata addresses after DNS and on every redirect,
  and connects only to the address it checked.

## Runtime (5.16) and High Availability (5.13)

- **HTTP server**: `utils/httpServer.ts` sets `keepAliveTimeout` above the load balancer's idle
  timeout, `headersTimeout` above that, and `requestTimeout`.
- **Redis**: one module, `utils/redis.ts`: reconnect with backoff (`redisRetry.ts`), retry only
  commands that are safe to retry (one queued while disconnected waits out a few reconnects; one in
  flight when the connection drops fails rather than being resent), and time every command out
  (`commandTimeout`), so a stalled Redis can't hang a request.
- **Secrets in the database** are sealed with AES-256-GCM under `ENCRYPTION_KEYS` /
  `ENCRYPTION_KEY_ID`, tagged with the key id (`utils/encryption.ts`), write-only through the API,
  never logged.
- **Caches** are bounded (size and expiry, `utils/boundedCache.ts`). When a stale value would be
  wrong (permissions, keys, access settings), the change is broadcast on Redis pub/sub and every
  pod drops its copy (`utils/cacheBroadcast.ts`, `utils/projectCache.ts`), after commit.
- **Retention**: every table that grows without bound has a retention job with its period in
  configuration; high-volume tables are range-partitioned by month (by day when a month is too
  large to drop at once), and a job creates future
  partitions and drops expired ones (`utils/partitions.ts`, `jobs/projectActivityPartitions.ts`).
- **Many pods**: jobs claim rows with `FOR UPDATE SKIP LOCKED`; work only one pod may do takes a
  lock: a Postgres advisory lock (`pg_advisory_xact_lock`, or `pg_try_advisory_xact_lock` to skip
  when another pod holds it) or a Redis lock with an expiry.
  Nothing another pod needs lives in memory or on local disk: files go to object storage or a
  `ReadWriteMany` volume.
- **Shutdown**: on `SIGTERM`, fail readiness (`utils/lifecycle.ts`), drain sockets and HTTP, let
  jobs finish, close Redis and Postgres, exit within `SHUTDOWN_TIMEOUT_SECONDS` (`index.ts`'s `stop`).
- **Health**: `/health/live` checks only the process. `/health/ready` fails while the pod is still
  starting or draining, and checks only what the pod can't serve without (`utils/health.ts`). It
  doesn't check Postgres or Redis: an outage would take every pod out at once, so requests answer
  503 instead.

## Websockets (5.14)

For services that push live updates (`templates/service/packages/exampleo/src/websocket/`):

- socket.io on `/ws` with the Redis adapter; `transports: ["websocket"]` only, so no sticky
  sessions. The Tereo token comes in the handshake's `auth`; no cookies, no credentialed CORS.
- **Messages come from the outbox**: the change writes a realtime row in its transaction
  (`utils/realtime.ts`); the worker's relay job publishes it through the Redis emitter after commit
  (`jobs/realtimeRelay.ts`). API pods never emit directly.
- **Hints, not data**: `{ type: "project.changed", id }`. Clients refetch; there is no replay. The
  exception is a stream whose clients can't refetch everything they show (chat): its messages may
  carry data when each has a cursor the client resyncs from on reconnect, and the service's docs
  say which messages do.
- **Rooms** are `<kind>:<id>`: each socket joins `user:<id>` and `org:<id>` (the organization the
  token is scoped to, when principals are per organization); `subscribe` to a resource room
  (`project:<id>`) is checked against the caller's permissions.
- **Re-checks**: a socket closes when its token expires and leaves rooms (or disconnects) when
  access is lost. Per-user and per-pod caps are enforced at handshake (`websocket/limits.ts`).
- The `-sdk` package exports the message names, payload types, room-name helpers and the error codes
  a client can receive (connection refusals, refused subscriptions), nothing else for sockets (`templates/service/packages/exampleo-sdk/src/realtime.ts`).

## Environment, Logging, Telemetry

- One schema, `src/env.ts`, default export `env`. Add a variable with a Zod type and a default;
  empty values count as unset. Never read `process.env` elsewhere in `src/`;
  only `telemetry/`, which loads with `node --import` before `env.ts`, does. Document it in
  `docs/configuration.md` and `.env.example`.
- Pino, object first: `logger.info({ projectId }, "msg")`; errors under `err`
  (`logger.error({ err }, "msg")`). `request_id` is added during a request, `trace_id` and
  `span_id` when traced (`src/telemetry/`, loaded with `node --import`).

## Deployment (5.12)

- `docker/Dockerfile` builds two images: `runtime` (the app, non-root `nodejs`, `HEALTHCHECK` on
  `/health/ready`, no Prisma CLI) and `migrate` (the Prisma CLI and migrations, published as
  `ghcr.io/vivo-us/<service>-migrate`). The Helm chart's migration hook and `docker-compose.yml`
  run the `migrate` image.
- `charts/<service>`, released at the image's version (section 7) and linted in CI: separate `api`
  (2 replicas by default) and `worker` Deployments, a PodDisruptionBudget for each, preferred pod
  anti-affinity, resource requests and limits, liveness and readiness probes,
  `terminationGracePeriodSeconds` longer than `SHUTDOWN_TIMEOUT_SECONDS`, external Postgres and
  Redis, and migrations as a Helm hook. Its README states what the service expects of Postgres and
  Redis in production (5.13).
- CI builds the image and smoke-tests it (starts it with its database and waits for
  `/health/ready`). `docker-compose.yml` at the root runs the whole stack from source. The migrate
  image's bundled licenses are credited in `NOTICE`.

## Adding a Resource

Follow the `new-feature` skill: declaration → model and migration → `utils/db/<table>.ts` → routes
(`routes` skill) → transaction with audit, event and realtime hint (`outbox` skill) → OpenAPI
(`openapi` skill) → tests (`service-test` skill) → docs (`docs` skill).

## Type I

A Type I application (standards 12) follows all of this except what 12.4 lists (the
`application-types` skill has the whole list): its chart runs one Deployment with `ROLE=all` and one
replica, with no worker Deployment, PodDisruptionBudget or anti-affinity and no stated Postgres or
Redis availability, and its SDK is private. It holds no credential for an outside system: shared
data comes from Zeteo, read-only, and an integration that needs credentials is the dev team's
(12.5).

## DO

- Validate every input with `validateBody/Params/Query`; throw error classes for every failure
- Keep Prisma in `utils/db/`; open transactions in controllers with `withTransaction`
- Record audit, events and realtime hints on the transaction's `tx`
- `requirePermission()` on every protected route; scope every query by the caller's organization
- Archive instead of deleting; record the actor on every mutation
- `.js` on every relative import, directory imports included (`./projects/index.js`)
- Sort imports with `npm run sort-imports`

## DON'T

- Never `res.status(400).json(...)`; throw
- Never call Tereo or any HTTP API inside a transaction, or send audit/events after commit by HTTP
- Never put `requireAuth` on individual routes, or a public API route outside `/v1` (`health/` and
  `well-known/` stay at the root)
- Never read `process.env` in `src/` outside `env.ts` (and `telemetry/`, which loads first); never write raw SQL without the schema prefix
- Never use `any`: `unknown` and narrow
- Never fetch a user-supplied URL except through the SSRF guard; never return or log a secret
- Never keep state another pod needs in memory; never leave a cache unbounded

Related skills: `routes`, `outbox`, `openapi`, `service-test`, `docs`, `new-feature`, `code-style`.

Per-area notes: `packages/<service>/docs/*.md`.
