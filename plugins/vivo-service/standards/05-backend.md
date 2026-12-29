# 5. Back-end services

Applies to: **service repositories**. The
[`routes`](https://github.com/vivo-us/vivo-coding-standards/blob/v1.0.0/plugins/vivo-service/skills/routes/SKILL.md), [`backend`](https://github.com/vivo-us/vivo-coding-standards/blob/v1.0.0/plugins/vivo-service/skills/backend/SKILL.md),
[`openapi`](https://github.com/vivo-us/vivo-coding-standards/blob/v1.0.0/plugins/vivo-service/skills/openapi/SKILL.md), [`outbox`](https://github.com/vivo-us/vivo-coding-standards/blob/v1.0.0/plugins/vivo-service/skills/outbox/SKILL.md), [`docs`](https://github.com/vivo-us/vivo-coding-standards/blob/v1.0.0/plugins/vivo-service/skills/docs/SKILL.md) and
[`new-feature`](https://github.com/vivo-us/vivo-coding-standards/blob/v1.0.0/plugins/vivo-service/skills/new-feature/SKILL.md) skills carry the detail.

## 5.1 Entry files and `ROLE`

The server package's `src/` has these files at the top:

| File         | Holds                                                                                                                                                                                                                                                             |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `preload.ts` | Loads `.env`. **The first import of every entry point** (server, CLI, seed, tests), because the logger reads its configuration when it loads                                                                                                                      |
| `env.ts`     | The one Zod schema for every environment variable. Invalid configuration stops the process at start with a clear error. Nothing else in `src/` reads `process.env`, except `telemetry/`, which loads with `node --import` before `preload.ts` and `env.ts` (5.12) |
| `app.ts`     | Builds the Express app (middleware and routes) without listening, so tests can build it too                                                                                                                                                                       |
| `worker.ts`  | Background work: queues, outbox processing, scheduled jobs                                                                                                                                                                                                        |
| `index.ts`   | The entry point. Reads `ROLE` and starts the API, the worker, or both                                                                                                                                                                                             |

`ROLE` is `all` (default), `api` or `worker`:

- `all`: one process does everything. Used for local development and small deployments.
- `api`: serves HTTP only. Scale it out behind a load balancer.
- `worker`: background work only. Answers `/health/live` and `/health/ready` on a separate port
  (`WORKER_HEALTH_PORT`).

One image runs all three ways. Even a service with no background work has `worker.ts` and `ROLE`.

## 5.2 Route layout

- Folders under `src/routes/` mirror the URL. The service's own API lives under `routes/v1/`.
  `health/`, `well-known/` and similar stay at the root.
  Public routes are versioned too (5.7).
- Each folder has:
  - `index.ts`: one `Router`, and only wires routes; no handler logic.
  - `controllers.ts`: the handlers.
  - `schemas.ts`: the Zod schemas for that folder's requests.
  - `middleware.ts`: only when there is route-local middleware.
- Every `:param` is mounted from **its own singular folder**: `/webhooks/:id` lives in
  `webhooks/webhook/`.
- Register in this order: static paths, then `:param` mounts, then `/`.
- `tests/conventions/routeLayout.unit.test.ts` enforces all of this (the [service template's](https://github.com/vivo-us/vivo-coding-standards/blob/v1.0.0/templates/service/packages/exampleo/src/tests/conventions/routeLayout.unit.test.ts)).

## 5.3 Shared utilities

| File                   | Rule                                                                                                                                                                                            |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `utils/errors.ts`      | Error classes (`NotFoundError`, `ForbiddenError`, …). Handlers throw them. **Never** `res.status(…).json(…)` directly                                                                           |
| `utils/validateReq.ts` | `validateBody`, `validateParams`, `validateQuery`, each taking a Zod schema from `schemas.ts`. Body schemas are strict (`z.strictObject`), so an unknown field is a `400`, not silently dropped |
| `utils/logger.ts`      | Pino, JSON. Object first: `logger.info({ meta }, "msg")`. Errors go under `err`: `logger.error({ err }, "msg")`. `request_id` during a request; `trace_id` and `span_id` when traced            |

## 5.4 Database

- **Postgres**, through **Prisma**.
- **One Postgres schema per data area** (`billing`, `inventory`, …) plus `core` for the outbox.
  There is no `public` schema. A data area is usually one top-level folder under `routes/v1/`, whose
  routes own the tables in its schema; several route areas may share a schema when they work on the
  same data (`account/`, `admin/` and `setup/` over `auth`).
- **Raw SQL always names the schema**: `"files"."objects"`, never `objects`.
- **`utils/db/`** exposes **one `db` object** for every table, with **one file per table**
  (`utils/db/messages.ts`), or per closely related table family when the tables are used together
  (the steps of a login flow). Code outside `utils/db/` doesn't call Prisma directly.
- Database fields are camelCase in Prisma and `snake_case` in Postgres (`@map`).

## 5.5 Migrations

- Generated by Prisma: `prisma migrate dev --create-only`.
- Raw SQL is appended to a generated migration only for what Prisma can't express: range
  partitioning, partial and opclass indexes, `CHECK` constraints.
- A migration may also hold a hand-written data migration (a backfill, a rename of stored values),
  if it is safe to run twice within the migration and a comment in the migration file says what it
  does and why.
- On partitioned tables Prisma emits a primary-key reset that Postgres rejects. Delete only that
  statement.

## 5.6 Actors and deletion

- Every mutation records **who did it**: a `created_by`, `updated_by`, `user_id`, … column holding
  a Tereo user ID. A client acts as its service-account user; the service itself acts as a system
  user.
- The actor column is a foreign key **where the user table is in the same database** (Tereo
  itself). In app services, whose users live in Tereo, it holds the Tereo user ID without a foreign
  key.
- **Users and organizations are deactivated or archived, never deleted.**
- **A row that other rows or audit entries refer to is archived, not deleted**: an `archivedAt`
  column records it, and a change to an archived row is refused (`409 resource_archived`).

## 5.7 Auth through Tereo

- Services never build their own sign-in, tokens or permission model.
- They use **`@tereo-io/sdk`** (`createCoreClient`) and verify Tereo tokens.
- **The caller's organization comes from the verified token**, never from a header, a query
  parameter or the body. A row in another organization is answered as `404`.
- Permissions, system roles, buckets, event types and clients are declared in **provisioning
  documents**, not created over HTTP.
- **Where `requireAuth` goes.** Public routes are versioned like the rest (`/v1/status`, not
  `/status`). When a service has no public routes, `requireAuth` is mounted once, on the `/v1`
  router. When it has some, the public routes are mounted first and `requireAuth` goes on the
  highest router that covers no public route. Never per route.
- **`requirePermission(…)` goes on every protected route.** A route whose access depends on the
  specific resource (per-bucket grants, a notification's recipients, an organization admin acting
  in their own organization, self-service routes) may authorize in its controller instead, if its
  OpenAPI operation names the required permission or grant in a **Required permissions** block and
  a convention test lists the route with the reason.
- **Permission levels** are `read < write < archive < delete < admin`; each includes the ones
  before it. A service declares only the levels it uses, named `<service>.<area>.<level>`
  (`exampleo.projects.write`). These five are the only levels: an action that seems to need its
  own permission (export, private reads) is given the level it belongs to, or its own area.
- MCP tools are served through **`@tereo-io/mcp`**, each tool gated by a Tereo permission.

## 5.8 Audit entries and events

Audit entries and webhook events are written through **Tereo's outbox** (the service's own
`core.core_outbox` table, through `@tereo-io/sdk`) **in the same transaction as the change they
describe**. Never send them as a separate HTTP call after the commit, and never make a network call
inside a transaction. Event types are declared in the provisioning document.

**Transactions open in controllers, through one helper**: `utils/transaction.ts` exports
`withTransaction(async (tx) => …)`. The controller passes `tx` to the `db` functions and to
`audit(tx, …)` / `emit(tx, …)`. Code outside `utils/` never calls Prisma's `$transaction`
directly.

Tereo itself is the one exception: it owns the outbox, so it writes audit entries and events with
its own `logAuditTx(tx, …)` / `emitTx(tx, …)` rather than through the SDK. Its transactions also
open through `withTransaction`.

## 5.9 Outbound HTTP

- All outbound HTTP to **third-party APIs** goes through **`@dianemo/core`**, for rate limiting
  and retries. Protocol clients (OIDC, SMTP) and webhook delivery don't, but they go through the
  SSRF guard (5.16) too.
- Integrations with a vendor's API are written as plugins in **dianemo-plugins**, one package per
  vendor, never inside a service.

## 5.10 OpenAPI

- The server package has `openapi/`: the spec split by area, bundled into
  `openapi/bundled-openapi.yaml`.
- CI lints the spec and bundles it. A route change that doesn't update the spec fails review.
- Each operation states the permission it needs **twice**: as a security scope
  (`security: [{ BearerAuth: [exampleo.projects.write] }]`), for tools, and in a **Required
  permissions** block in its description, for readers. Public operations have `security: []`.

## 5.11 Tests

Services follow [4.8](https://github.com/vivo-us/vivo-coding-standards/blob/v1.0.0/standards/04-tooling.md#48-tests), and add:

- A second Vitest project, **`int`**: one real server against real Postgres and Redis.
- Rules that apply across the codebase live in `tests/conventions/` as unit tests.
- **Tags.** Every test file starts with `@module-tag` lines naming its area and kind, so a subset
  runs with `npm run test:local -- --tags-filter "<expression>"`.
- **800-line cap.** A test file over 800 lines is split by aspect, or listed with its reason and a
  ceiling in `tests/conventions/oversize.ts`. The test-layout convention test enforces both.
- **No test-mode auth shortcut.** Integration tests run against the **released Tereo image**
  (started with the test stack), never against a mocked Tereo or a test mode with fake tokens.
- Tereo issues user tokens only through browser sign-in, so tests use **test clients**: a
  test-only provisioning document declares one client per access level (none, read, write,
  archive, …), each with a role, and tests get real tokens for them with the client-credentials
  grant. Each client acts as its own service-account user.

The [`service-test`](https://github.com/vivo-us/vivo-coding-standards/blob/v1.0.0/plugins/vivo-service/skills/service-test/SKILL.md) skill carries the detail.

## 5.12 Deployment

- **Docker image**, built from `docker/Dockerfile`. It runs as the non-root user `nodejs` and has a
  `HEALTHCHECK` on `/health/ready`. CI builds it and smoke-tests it (starts it with
  its database and waits for `/health/ready`).
- **Migrations run from a separate image.** The app image carries no migration tooling (the
  Prisma CLI is a dev dependency). A `migrate` target in the same Dockerfile carries the CLI and
  the migrations and is published as `ghcr.io/vivo-us/<name>-migrate` with the same tags; the
  Helm migration hook and `docker-compose.yml` use it. Its bundled licenses are credited in
  `NOTICE`; the license check covers the app image's production dependencies.
- **`docker-compose.yml`** at the root runs the whole stack locally from source.
- **Helm chart** in `charts/<name>`, released at the image's version
  ([Section 7](https://github.com/vivo-us/vivo-coding-standards/blob/v1.0.0/standards/07-releases.md)), with external Postgres and Redis and migrations as a Helm hook.
  CI lints it.
- **OpenTelemetry** in `src/telemetry/`, loaded with `node --import` before the app. Traces export
  over OTLP when configured, and logs carry `trace_id` and `span_id`.

## 5.13 High availability

Every service runs as several pods at once in production. These rules keep that safe. A Type I
application runs as one pod; it follows every rule here except _Helm chart defaults for production_
and _Databases_ ([12.4](12-application-types.md#124-what-type-i-doesnt-require)).

- **Graceful shutdown.** On `SIGTERM` a pod fails readiness first, stops accepting connections,
  drains HTTP requests and websockets, lets in-flight jobs finish, closes Postgres and Redis, and
  exits within `SHUTDOWN_TIMEOUT_SECONDS`. The chart's `terminationGracePeriodSeconds` is longer than
  that timeout.
- **Safe with many workers.** Any job may run on several worker pods at the same time. Jobs claim
  rows with `FOR UPDATE SKIP LOCKED`; work only one pod may do takes a lock: a Postgres advisory
  lock (`pg_advisory_xact_lock`, or `pg_try_advisory_lock` to skip when another pod holds it) or a
  Redis lock with an expiry.
- **Health endpoints.** `/health/live` checks only that the process is running. `/health/ready`
  fails while the pod is draining or still starting, and checks only what the pod can't serve
  without. It doesn't fail on a Postgres or Redis outage, which would take every pod out of
  service at once; requests fail with `503` instead. The worker serves the same pair
  on its health port. Kubernetes probes and the Docker smoke test use them.
- **No local state.** A pod keeps nothing on local disk or in memory that another pod needs.
  Files go to object storage or a `ReadWriteMany` volume; sessions, caches and limits that matter across requests go to Redis
  or Postgres.
- **Shared rate limits.** Rate limits are kept in Redis, so every pod enforces the same budget.
- **Idempotency.** `POST` endpoints accept an `Idempotency-Key` header (standard-protocol
  endpoints follow their specification instead; see 5.15). Unauthenticated `POST`s are exempt when
  the caller has no identity to scope a key to and the body carries a one-time secret (setup,
  password reset and setup, email verification, shared-link unlock); each is listed by operation in
  the OpenAPI and in the idempotency convention test. The key and the response
  are stored, with an expiry, so a retry that reaches another pod returns the same result instead
  of repeating the change.
- **Helm chart defaults for production**: separate `api` and `worker` Deployments with their own
  replica counts (`api` defaults to 2), a PodDisruptionBudget for each, preferred pod
  anti-affinity, resource requests and limits, and liveness and readiness probes.
- **Databases.** Each chart's README states what the service expects of Postgres (high
  availability, point-in-time-recovery backups) and Redis (persistence, failover) in production.

## 5.14 Websockets

For services that push live updates to browsers.

- **socket.io on `/ws`**, with the Redis adapter, so a message reaches clients on every pod.
- **WebSocket transport only** (`transports: ["websocket"]`). With no long-polling fallback, any
  pod can take any connection and no sticky sessions are needed.
- **Authentication.** The client sends its Tereo access token in the handshake's `auth` field. The
  server verifies it on connect. No cookies and no credentialed CORS.
- **Messages come from the outbox.** A change writes its outbox row in its own transaction; after
  commit the worker publishes the message through the socket.io Redis emitter. Nothing is sent for
  work that rolled back, and API pods never emit directly.
- **Messages are hints, not data**: `{ type: "project.changed", id }` tells a client what to
  refetch. On reconnect, a client refetches what it shows. There is no replay log. The exception
  is a stream whose clients can't refetch everything they show (chat): its messages may carry
  data when each has a cursor the client resyncs from on reconnect. The service's docs say which
  messages do.
- **Rooms** are named `<kind>:<id>`. The server joins each socket to `user:<id>` and `org:<id>`
  (or the organization the token is scoped to, when principals are per organization).
  Clients `subscribe` and `unsubscribe` to resource rooms (`project:<id>`), and each subscription
  is checked against the user's permissions.
- **Permission re-checks.** A socket is disconnected when its token expires, and removed from rooms
  (or disconnected) when the user loses access.
- **Limits.** Per-user and per-pod connection caps are enforced during the handshake. Sockets are
  drained on shutdown (5.13).
- **Types in the SDK.** The service's `-sdk` package exports the message names, payload types and
  room-name helpers, and the error codes a client can receive (connection refusals, refused
  subscriptions), and nothing else for websockets. The server and the UI both use them.
- **Tests.** Integration tests connect with `socket.io-client` using real test-client tokens:
  refused without a valid token, a message after a change, nothing after a rolled-back change, a
  subscription refused without permission, and access lost when permission is removed.

## 5.15 API conventions

- **Standard protocols.** An endpoint that implements a published protocol — OAuth 2.0 and OpenID
  Connect (RFC 6749, 6750, 7009, 7662, 8414; OpenID Connect Core and Discovery), SCIM 2.0
  (RFC 7643, 7644) and the like — follows that specification wherever it differs from this section
  or from 5.13: request and response shapes, the error body, status codes, pagination, conditional
  requests and headers. It returns `X-Request-Id` and logs `request_id` as well; only what the
  specification leaves open follows this standard. The OpenAPI names the RFC each such operation
  follows, and the convention tests that check these rules (`errorCodes`, idempotency, pagination)
  list the operations as exceptions by path, with the RFC as the reason.
- **Errors** have one shape: `{ "error": "<code>", "error_description": "<text>", "request_id":
"<id>" }`. `error` is a snake_case code clients branch on; `error_description` is for people and
  may change. A validation failure adds `issues: [{ path, message }]`, one per failed field.
  `docs/errors.md` lists every code, and a convention test (`tests/conventions/errorCodes`) checks
  that every code the code can throw is well formed and maps to a status.
- **Pagination** is by cursor. No page numbers or offsets.
  - **Request.** List endpoints take `limit`, `cursor`, `sort` and `sortDir` (`asc` or `desc`), and
    the filters below. `sort` is one of the fields the endpoint allows. `limit` defaults to 50 and
    is at most 200; an endpoint that needs other limits states them in its OpenAPI.
  - **Order.** Rows are ordered by the sort field, then by `id` ascending as a tie-breaker, and the
    next page is read by keyset (the rows after the last row's sort value and id), the previous
    page likewise (the rows before the first row's). Rows added or removed between pages never
    make a page repeat or skip another row. A row whose sort
    value changes between pages can be skipped or repeated, so clients drop repeats by `id`.
  - **Response.** `{ data, hasMore, limit, nextCursor, prevCursor }`. `nextCursor` reads the page
    after this one and is null on the last page; `prevCursor` reads the page before and is null on
    the first. `hasMore` says whether a page follows. API fields are camelCase; the error body above
    is the one exception.
  - **Total.** A list may offer `includeTotal=true`, which adds `total`: how many rows the filters
    match across every page, ignoring the cursor. Each list decides whether it offers it: one too
    big to count on request doesn't, and answers `includeTotal=true` with `400 invalid_request`.
    Lists that offer it list the parameter in their OpenAPI. Clients ask on the first page only.
  - **Cursors** are opaque to clients: base64url JSON holding the sort and its direction, the sort
    value and id of the row it continues from (a page's last row for `nextCursor`, its first for
    `prevCursor`), which way it pages, the list it came from (a hash of the request path) and a
    hash of the filters (every other query parameter except `limit` and `includeTotal`), signed
    with HMAC-SHA256 under a key used for nothing else. A cursor names the key that signed it, and
    the service keeps the older keys to verify with, so a key rotates without breaking cursors
    already handed out.
  - **Refusals.** A cursor that was changed, came from another list, or is read with another
    `sort`, `sortDir` or filters is `400 invalid_cursor`. Tests cover each.
- **Filtering** is by query parameter on list endpoints.
  - **Syntax.** `filter[<field>]=<value>`, compared by `filter[<field>_op]` (`equals` when absent).
    Ranges put the operator in the key: `filter[<field>_gt]`, `_gte`, `_lt`, `_lte`.
  - **Operators.** `equals`, `in` (comma-separated values), `contains`, `startsWith` and
    `endsWith` (ignoring case, with `%`, `_` and `\` matched literally), `gt`, `gte`, `lt`, `lte`.
    No others.
  - **Fields.** Each list allows its own fields and, per field, its own operators, and its OpenAPI
    lists them as parameters. A field is a field of the resource as clients see it: the service may
    answer it from a column of the row, a related row or a derived condition. A field or operator the list doesn't allow, or a value of the wrong
    type, is `400 invalid_request`.
  - **Combining.** Repeating a filter adds a clause; every clause must hold (AND). Filters only
    narrow what the caller may already see, never widen it.
  - **Limits.** A value is at most 500 characters, `in` takes at most 100 values, and one filter at
    most 20 clauses.
  - Flags that aren't a field comparison, such as `includeArchived`, stay their own parameters and
    count as filters for the cursor.
- **Request IDs.** A request's `X-Request-Id` is used if valid, otherwise one is generated. It is
  returned on every response, logged as `request_id`, and included in error bodies.
- **Security headers and CORS.** `helmet` on every app. CORS allows only the origins listed in
  configuration, never `*` with credentials.
- **Request limits.** Every service sets an explicit JSON body limit (100 KB unless a route needs
  more) and answers `413` above it and `414` for an over-long URL, in the error shape above.
- **Conditional requests.** A resource's `GET` returns an `ETag`. Updates accept `If-Match` and
  answer `412` when the resource has changed since. A service may require it, answering `428` when
  it is missing, and says so in its docs.

## 5.16 Runtime

- **HTTP server timeouts** are set in `utils/httpServer.ts`: `keepAliveTimeout` above the load
  balancer's idle timeout, plus `headersTimeout` and `requestTimeout`.
- **Redis** is reached through one module (`utils/redis.ts`) that reconnects with backoff, retries
  commands that are safe to retry, and times out commands so a stalled Redis can't hang a request.
- **Database errors** are mapped to API errors in `utils/prismaErrors.ts`: a unique violation
  becomes `409`, a missing row `404`, and so on. Raw Prisma errors never reach a client.
- **Data retention.** Every table that grows without bound has a retention job, with its period in
  configuration. High-volume tables are range-partitioned by month (by day when a month is too
  large to drop at once); a job creates future
  partitions and drops expired ones.
- **Secrets stored in the database** (API tokens, credentials) are encrypted with AES-256-GCM
  under a key from the environment, tagged with the key's ID so keys can be rotated. They are
  write-only through the API.
- **In-memory caches** are bounded: each has a maximum size and an expiry. When serving a stale
  value would be wrong, not just slightly old (permissions, signing keys, settings that decide
  access), the change is announced on a Redis pub/sub channel and every pod drops its copy at
  once.
- **Database statement timeouts.** Every database connection has a default `statement_timeout`
  (30 seconds unless the service needs less). Known-long work (a migration, a retention job, a
  report) raises it for its own transaction with `SET LOCAL statement_timeout`; nothing turns it
  off.
- **SSRF protection.** Any request to a URL a user supplied goes through a guard that refuses
  private, loopback, link-local and cloud-metadata addresses, checked after DNS resolution and on
  every redirect.

## 5.17 Documentation

- Each area has a page in `packages/<name>/docs/<area>.md`: what it does, its rules, and how the
  code is organized.
- `docs/configuration.md` lists every environment variable with its default and meaning.
- `docs/errors.md` lists the error codes (5.15).
- The [`docs`](https://github.com/vivo-us/vivo-coding-standards/blob/v1.0.0/plugins/vivo-service/skills/docs/SKILL.md) skill says how these pages are written.
