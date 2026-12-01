---
name: backend
description: Backend patterns for this service — one Express/Prisma/Postgres service. Use when creating or changing routes, controllers, Zod validation, error handling, db functions, Prisma models or migrations, permissions or event types, audit entries or webhook events, env vars, or outbound HTTP calls.
paths:
  - packages/exampleo/src/**
  - packages/exampleo/prisma/**
  - packages/exampleo/openapi/**
---

# Backend Patterns

A Vivo service is **one service** (`packages/exampleo`) with **one Postgres database**, a schema per
area and no `public` schema. Areas share one Express app, one `db` object and one env schema;
nothing calls another area over HTTP. Authentication, files, webhooks, notifications and audit are
**tereo's**, reached through `@tereo-io/sdk`. Outbound HTTP goes through `@dianemo/core`.

The service is `packages/exampleo`, port 4041 (a worker's probes on 4042). Its Postgres schemas
are `exampleo` (projects, project activity, idempotency keys, the realtime outbox) and `core` (the
Tereo SDK's outbox). Its one area is projects; realtime (sockets on `/ws`) and the jobs in
`src/jobs/` serve it.

## Package Layout

```
packages/exampleo/
├── prisma/schema.prisma          # The one schema; client generated to prisma/generated/client
├── openapi/                      # One spec for the service (see the `openapi` skill)
├── tereo-provisioning.json       # Generated from src/definitions/tereoDeclaration.ts; commit both
└── src/
    ├── preload.ts                       # Loads .env; the FIRST import of every entry point
    ├── env.ts                           # The one Zod env schema — `import env from "./env.js"`
    ├── index.ts / app.ts / worker.ts    # Entry, Express app, background work (ROLE=all|api|worker)
    ├── definitions/                     # What the service declares: permissions, roles, event types
    ├── middleware/                      # Shared middleware: auth.ts (authenticate, callerOf, requirePermission), …
    ├── routes/                          # Mirrors the URL (see the `routes` skill)
    ├── utils/
    │   ├── db/{table}.ts                # Prisma calls, one file per table; db/index.ts = the one `db`
    │   ├── errors.ts                    # AppError and its subclasses
    │   ├── validateReq.ts               # validateBody / validateParams / validateQuery
    │   ├── transaction.ts               # The mutation transaction helper (see the `outbox` skill)
    │   ├── tereo.ts                     # The one @tereo-io/sdk core client
    │   └── logger.ts                    # Pino
    ├── jobs/                            # Background work, started from worker.ts
    └── tests/                           # Mirrors src/ (see the `test` skill)
```

## Route Layout and Registration Order

Where a route's files go, what each file holds, `:param` folders and the order routes register in
are in the `routes` skill (enforced by `tests/conventions/routeLayout.unit.test.ts`). **REQUIRED:**
load it before adding or moving a route.

## Validation

- Always Zod. `validateBody(schema, req)`, `validateParams(schema, req)`, `validateQuery(schema, req)`
  from `utils/validateReq.ts` — they throw `ValidationError` (400 `invalid_request`).
- Ids are UUIDv7: param schemas use `z.guid()` — any 8-4-4-4-12 hex id, as Postgres takes it
  (`z.uuid()` refuses ids outside RFC 9562's variants).
- **Lists are cursor-paginated**: a limit, an opaque cursor and a sort; the response is
  `{ data, hasMore, limit, nextCursor }`. No offset pagination.
- Query flags (`includeArchived`) parse booleans with
  `z.enum(["true","false"]).transform(v => v === "true")`, never `z.coerce.boolean()` (which reads
  `"false"` as true).

## Error Handling

- Throw the classes from `utils/errors.ts` — never `res.status(400).json(...)`. All extend
  `AppError`; the body is `{ error: <code>, error_description, ...details }`.
- `ValidationError` 400 · `BadRequestError(code, message)` 400 · `UnauthorizedError` 401 ·
  `ForbiddenError` 403 · `NotFoundError` 404 · `ConflictError(message, code?)` 409 ·
  `TooManyRequestsError` 429 · `ServiceUnavailableError` 503. Archive state is a 409
  (`resource_archived`, `already_archived`, `not_archived`).
- A 404 means the row is not there **or the caller may not see it** — never reveal that a row the
  caller cannot read exists.
- Prisma constraint errors: map unique and restrict violations to a 409 with a specific message
  (`utils/prismaErrors.ts`); unmapped ones reach `errorHandler` as a generic 409 `conflict`.
- `errorHandler` is last in `app.ts`, after a catch-all `NotFoundError`. Anything it doesn't
  recognise — a library error included — is a 500 `server_error` that leaks nothing.
- A new error code is documented where the service lists its codes, and in the OpenAPI responses.

## Authentication, Organizations and Access

- Callers sign in through tereo. Tokens are checked by the service's `authenticate` middleware
  (`middleware/auth.ts`, built on `@tereo-io/sdk`), mounted **once** on the router above what it
  protects — never per route. Controllers read the caller with `callerOf(req)`.
- `requirePermission(name)` goes on **each route**. Permission names are tereo's dotted,
  hierarchical form, `exampleo.<resource>.<action>`: `read < write < archive < delete < admin`;
  `x.admin` covers its subtree, and the bare `admin` covers everything.
- The organization comes from the **token**, never a header. Every query on organization-owned rows
  puts `organizationId` in its base `where`; a row from another organization is a 404.
- Finer access rules (ownership, grants, visibility) live in one place per service and are called
  from route middleware or controllers — never re-implemented inline.
- The service's permissions, roles and event types are declared in `src/definitions/` and written
  to its tereo provisioning document (`npm run tereo:provisioning`); commit both together.

`requireAuth` (this repo's name for `authenticate`) is mounted once, on the `/v1/projects` mount
in `routes/v1/index.ts`: `/v1/status` is public and mounted before it. Controllers read the caller
with `callerOf(req)`; `requirePermission(PERMISSIONS.…)` on each route. Organization scoping is in
the queries (`db.projects.findInOrganization`); there is no finer access rule yet.

## Database Layer

- Prisma calls live in `utils/db/{table}.ts`, one file per table, aggregated by `utils/db/index.ts`
  into one default export: `import db from "../../utils/db/index.js"` → `db.projects.get(id)`.
- Controllers call `db.*`, not `prisma`.
- Every write function takes an optional transaction: `(…, tx?: Prisma.TransactionClient)` with
  `const client = tx ?? prisma;`.
- `get` throws `NotFoundError`; `findById` / `getBy…` return `null` for the caller to decide.
- No network call (tereo, an outbound HTTP request) inside a transaction: the round trip holds the
  transaction's row locks. Make it before, or after commit.
- **Raw SQL** names the schema on every table — `"exampleo"."projects"`, `"core"."core_outbox"`.
  There is no `public` schema.

## Prisma Conventions

- One `prisma/schema.prisma`; every model and enum carries `@@schema("exampleo")`. Import the client
  and types from `prisma/generated/client/index.js`.
- `id String @id @default(uuid(7)) @db.Uuid`; foreign keys `@db.Uuid`.
- camelCase fields, `@map("snake_case")` columns, `@@map("table_name")` tables.
- `createdAt @default(now())`, `updatedAt @updatedAt`, both mapped.
- **Actors**: every mutation records who made it. Every "who" column (`createdBy`, `userId`, …) is a
  `@db.Uuid` naming a real actor — a person, a service account acting for a client, or the
  service's system user for background work — never free text.
- **Archive, don't delete**: archivable rows have `archivedAt DateTime? @map("archived_at")` +
  `@@index([archivedAt])`; mutations on archived rows are refused. Users and organizations are
  deactivated or archived, never deleted.
- Organization-owned models have `organizationId` (`@db.Uuid`), indexed with the columns lists
  filter on.

## Migrations

- `npx prisma migrate dev --create-only --name <name>`, review the SQL, then
  `npx prisma migrate deploy`.
- Append raw SQL only for what Prisma can't express: range partitioning, partial/opclass/GIN
  indexes, CHECK constraints.
- On a range-partitioned table Prisma emits a PK-reset statement Postgres rejects — delete only that
  statement.

## Audit Entries and Webhook Events

Every mutation records its audit entry and webhook event **in its own transaction**, through tereo's
outbox (`@tereo-io/sdk`'s `core.outbox`), so they exist exactly when the write commits. Never
fire-and-forget after commit. Event types are declared before they are emitted. Invoke the `outbox`
skill for the call pattern.

## Outbound HTTP

Every call to an external API goes through `@dianemo/core` (rate limits, retries, budgets) — never a
bare `fetch` or `axios` to a third party. Integrations with a specific external API belong in
[dianemo-plugins](https://github.com/vivo-us/dianemo-plugins), not in the service.

## App Wiring

- `app.ts` order: `trust proxy` → request id → `helmet()` → CORS → `routes` (`routes/index.ts`) →
  catch-all `NotFoundError` → `errorHandler`.
- `routes/index.ts`: `/health` (DB + Redis probe, 503 `degraded` on failure), then `/v1`.
- `index.ts` starts by `ROLE`: `all` runs the API and the worker, `api` only the API, `worker` only
  background work. Shutdown drains and closes Postgres and Redis.
- Background work goes in `src/jobs/`, started from `worker.ts`.

## Environment Variables and Logging

- One schema: `src/env.ts`, default export `env`. Add the variable there with a Zod type and a
  default; empty values count as unset. Never read `process.env` elsewhere.
- `src/preload.ts` must be the first import of every entry point.
- Log with Pino, object first: `logger.info({ projectId }, "msg")`; errors under `err`
  (`logger.error({ err }, "msg")`) so Pino serializes the stack.

## Adding a Resource

1. `src/routes/v1/{area}/…/{resources}/` with `index.ts`, `schemas.ts`, `controllers.ts`, plus
   `{resource}/` for the `/:id` routes (see the `routes` skill)
2. Model in `prisma/schema.prisma` (right `@@schema`), migration via `--create-only`
3. `src/utils/db/{table}.ts`, added to `utils/db/index.ts`
4. Permissions and event types in `src/definitions/`; regenerate the provisioning document
5. Audit entry and webhook event in every mutation's transaction (`outbox` skill)
6. Mount the router in its parent `index.ts` (respect registration order)
7. OpenAPI paths and schemas (`openapi` skill); tests mirroring the route (`test` skill)

## DO

- Validate every input with `validateBody/Params/Query`; throw error classes for every failure
- Keep Prisma in `utils/db/`; pass `tx` through for writes inside a transaction
- Record audit and events inside the mutation's transaction
- `requirePermission()` on every route; scope every query by the caller's organization
- Archive instead of deleting; record the actor on every mutation
- `.js` on every relative import, directory imports included (`./projects/index.js`)
- Sort imports with `npm run sort-imports`

## DON'T

- Never `res.status(400).json(...)` — throw
- Never audit or emit outside the transaction, or fire-and-forget after commit
- Never put authentication on individual routes
- Never read `process.env` outside `env.ts`
- Never write raw SQL without the schema prefix
- Never use `any` — `unknown` and narrow
- Never call an external API without `@dianemo/core`, or add a third-party integration here

## Additional Resources

- Code examples (routers, middleware, schemas, controllers, db layer, raw SQL, Prisma model, env):
  [examples.md](examples.md)
- Related skills: `routes`, `outbox`, `openapi`, `test`, `new-feature`

Per-area notes: `packages/exampleo/docs/projects.md`, `realtime.md`, `errors.md`,
`configuration.md`; and the root `CLAUDE.md`.
