---
name: new-feature
description: End-to-end checklist for adding a feature to this service — declaration, schema, routes, audit and events, OpenAPI, tests, docs, SDK and UI
disable-model-invocation: true
argument-hint: "<feature-name> [area]"
---

# New Feature Checklist

End-to-end guide for adding **$ARGUMENTS** to the service.

The service is one package, `packages/exampleo`, with one Postgres database and a schema per area.
All paths below are relative to `packages/exampleo` unless they start with `packages/`. Commands
are in the `dev` skill; patterns in `backend`, `routes`, `outbox`, `openapi` and `test`.

The one area is projects (`docs/projects.md`); realtime (`docs/realtime.md`) carries change
hints for every area.

Before you start: the service stays generic. A need specific to one consuming app belongs in that
app, through the service's public API and provisioning documents.

## Step 1: Declaration (`src/definitions/`)

- [ ] Permissions, named `exampleo.<resource>.<action>`, hierarchical:
      `read < write < archive < delete < admin`, `x.admin` covers its subtree
- [ ] Roles, only if an existing role shouldn't simply cover the new permissions
- [ ] Webhook event types, named `exampleo.<resource>.<verb>`
- [ ] `npm run tereo:provisioning`, and commit `tereo-provisioning.json` with the source
- [ ] Never declare under another service's namespace

## Step 2: Database model (`prisma/schema.prisma`)

- [ ] The model with `@@schema("exampleo")` and `@@map("snake_case_table")`; columns get
      `@map("snake_case")`
  - `id String @id @default(uuid(7)) @db.Uuid`
  - `organizationId String @map("organization_id") @db.Uuid` when the row is organization-owned
  - Every "who" column (`createdBy`, `userId`, …) is a `@db.Uuid` naming the actor
  - `createdAt DateTime @default(now()) @map("created_at")`,
    `updatedAt DateTime @updatedAt @map("updated_at")`
  - Things that are retired get `archivedAt DateTime? @map("archived_at")` — archive, don't delete
  - `@@index` the foreign keys and the columns lists filter on
- [ ] `npx prisma migrate dev --create-only --name <name>`
- [ ] Append raw SQL only for what Prisma can't express — range partitioning, partial, opclass and
      GIN indexes, CHECK constraints. On a partitioned table, delete only the PK-reset statement
      Prisma emits
- [ ] Raw SQL names tables with their schema (`"exampleo"."projects"`) — there is no `public` schema
- [ ] `npx prisma migrate deploy`, `npx prisma generate`
- [ ] DB functions in `src/utils/db/<table>.ts` (get, list, create, update, archive, …), each taking
      an optional `tx?: Prisma.TransactionClient`; add the module to `src/utils/db/index.ts`
- [ ] Seed data, if any, stays idempotent

## Step 3: Access

- [ ] Add or extend the access rule where the service decides access — never inline in a controller
- [ ] Rows from another organization, or rows the caller may not read, are 404s

## Step 4: Routes (`src/routes/v1/`)

Follow the `routes` skill for where each file goes and the registration order —
`tests/conventions/routeLayout.unit.test.ts` enforces the layout.

- [ ] `schemas.ts` — Zod schemas: bodies, `:param` params (`z.guid()`), the cursor list query
- [ ] `controllers.ts` — handlers
  - `validateBody/validateParams/validateQuery` from `utils/validateReq.ts`
  - `callerOf(req)` for the caller
  - Call `db.<table>.*`, not Prisma directly
  - Throw the error classes from `utils/errors.ts` — never `res.status(400).json(...)`
  - Lists return `{ data, hasMore, limit, nextCursor }`
- [ ] `index.ts` — the router. Item routes in a singular subfolder (`Router({ mergeParams: true })`)
      mounted with `router.use("/:id", …)`
  - Authentication is already on the router above — don't add it per route
  - `requirePermission("<name>")` on every route
- [ ] Mount the router in its parent `index.ts`
- [ ] Outbound calls to an external API go through `@dianemo/core`
- [ ] ESM: `.js` on every relative import, directory imports included (`./projects/index.js`)
- [ ] `npm run sort-imports`

## Step 5: Audit and webhooks — in the transaction

- [ ] Wrap each mutation in the service's transaction helper (`utils/transaction.ts`)
- [ ] `getTereo().outbox.audit(tx, { userId, organizationId, action, entityType, entityId, … })`,
      with `computeChanges(old, new)` for updates
- [ ] `getTereo().outbox.emit(tx, { organizationId, eventType, entityType, entityId, data })`
- [ ] Both commit or roll back with the business write; no network call inside the transaction; no
      fire-and-forget for anything that must happen

## Step 6: OpenAPI (`openapi/`)

- [ ] Path file `openapi/paths/<area>/<resource>.yaml`, keyed by the full path (`/v1/…`)
- [ ] Schemas in `openapi/components/<area>/schemas.yaml`, referenced from `openapi/openapi.yaml`
- [ ] A tag in that area's `x-tagGroups` entry; a **Required permissions** block per operation
- [ ] Every public operation says `security: []`; webhook definitions for new webhook events
- [ ] `npm run openapi:build` and commit the bundle

## Step 7: Tests (`src/tests/`)

- [ ] `src/tests/routes/<URL path>/<folder>.test.ts`, plus `.validation.unit` and `.permissions`
      files; tags one per line (see the `test` skill)
- [ ] Real users and tokens — no test-mode auth, no hand-made tokens
- [ ] Cover: create, read, update, archive/restore, list with cursor pagination
- [ ] Cover: 403 without the permission, 400 on bad input, 404 on unknown or unreadable ids, and
      another organization's token seeing nothing
- [ ] Assert the audit and webhook outbox rows for each mutation, and that a rollback leaves none
- [ ] Clean up what the file creates

## Step 8: SDK — if consumers need it

- [ ] Request, types and client method in `packages/exampleo-sdk/src/`; tests alongside
- [ ] Breaking change to the SDK → `major` version plan

## Step 9: UI — if the repo has one

- [ ] Build the screen from `@kosmeo-ui/react` primitives; a missing primitive goes upstream into
      `@kosmeo-ui/react`, not a one-off here
- [ ] Put it in its feature folder (`src/features/<feature>/`) and its route under `src/app/routes/`
      (see the `ui` skill)
- [ ] Gate it on the permission the API requires

## Step 10: Documentation

- [ ] `packages/exampleo/docs/<area>.md` — the new resource, endpoints, permissions, events
- [ ] Root `CLAUDE.md` / `README.md` if layout, conventions or the _Current state_ section changed

## Step 11: Finalize

- [ ] `npm run format`, `npm run sort-imports`, `npm run lint`, `npm run check`
- [ ] `npm run test:unit` plus the feature's own `int` files (the full suite runs in CI)
- [ ] `npm run openapi:lint` if the spec changed
- [ ] `npm run version-plan` for every released package the feature changed; breaking = `major`
