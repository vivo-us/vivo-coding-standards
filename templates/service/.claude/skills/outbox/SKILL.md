---
name: outbox
description: Transactional audit entries and webhook events in an app service — @tereo-io/sdk's outbox (core.outbox.audit / core.outbox.emit) written in the mutation's own transaction, the core_outbox table, the reaper, and adding an event type. Use when writing a mutation that must be audited or emit a webhook event, adding or changing an event type, touching the transaction helper, or wiring the tereo outbox.
paths:
  - packages/exampleo/src/routes/**
  - packages/exampleo/src/jobs/**
  - packages/exampleo/src/utils/transaction.ts
  - packages/exampleo/src/utils/tereo.ts
  - packages/exampleo/src/worker.ts
  - packages/exampleo/src/definitions/**
---

# Transactional Writes — Audit Entries and Webhook Events

An app service records every change's audit entry and webhook event **in the transaction that makes
the change**, so they exist exactly when the business write commits, and not at all when it rolls
back. It does this through `@tereo-io/sdk`'s outbox: rows in the service's **own** database, sent to
tereo after commit by a reaper.

| Piece               | Where                                                                                                   | What it does                                                         |
| ------------------- | ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `core.core_outbox`  | The service's database, `core` schema, created by the service's own migration                           | Pending rows: `destination = "audit"` or `"webhook"`                 |
| `getTereo().outbox` | `utils/tereo.ts` — the one `createCoreClient({ …, outbox: { db: prisma, table: "core.core_outbox" } })` | `audit(tx, …)` and `emit(tx, …)` write a row on the caller's `tx`    |
| Transaction helper  | `utils/transaction.ts`                                                                                  | Opens the mutation's transaction; the only way controllers start one |
| Reaper              | Started by `getTereo().start()` at boot; dispatches only where `outbox.dispatch` is on (not `ROLE=api`) | Claims due rows, sends them to tereo, deletes on success             |

tereo's database is not the service's, so nothing here writes tereo's tables: both audit entries and
webhook events go through the outbox.

The helper is `withTransaction(async (tx) => …)` in `utils/transaction.ts`; `audit(tx, …)` and
`emit(tx, …)` in `utils/outbox.ts` wrap `getTereo().outbox` with typed event types. Alongside, in
the same transaction, each change writes `exampleo.project_activity` and a realtime hint
(`publishProjectChanged`, `utils/realtime.ts`), which the worker's `realtimeRelay` job sends after
commit.

## Mental model

1. **Inside a Prisma transaction**, make the business write, then call `getTereo().outbox.audit(tx, …)`
   and/or `getTereo().outbox.emit(tx, …)` on the same `tx`.
2. **After commit**, the reaper claims due rows with `FOR UPDATE SKIP LOCKED`, dispatches each
   (`audit` → `audit.logAsync`, `webhook` → `webhooks.emitAsync`), and **deletes the row on
   success**. Failures back off; after `maxAttempts` the row is **dead-lettered and kept** for replay.
3. **The outbox row id is the idempotency key**, injected by the reaper. A retry after a crash
   between dispatch and delete is deduplicated by tereo.

## Call-site pattern

```typescript
const project = await withTransaction(async (tx) => {
  const existing = await db.projects.get(projectId, tx);
  const updated = await db.projects.update(projectId, body, tx);
  await getTereo().outbox.audit(tx, {
    userId: caller.userId,
    organizationId: caller.organizationId,
    action: "UPDATE",
    entityType: "Project",
    entityId: updated.id,
    entityName: updated.name,
    changes: AuditLogServiceClient.computeChanges(existing, updated),
  });
  await getTereo().outbox.emit(tx, {
    organizationId: caller.organizationId,
    eventType: "exampleo.project.updated",
    entityType: "Project",
    entityId: updated.id,
    data: formatProject(updated),
  });
  return updated;
});
```

- `audit(tx, entry)`: `userId` (the actor, a UUID), `action`
  (`CREATE | UPDATE | DELETE | MERGE | ARCHIVE | RESTORE`), `entityType`, `entityId`, and optionally
  `organizationId`, `entityName`, `changes`, `metadata`, `ipAddress`, `correlationId`. **Nothing is
  filled from the request** — pass `ipAddress` and `correlationId` yourself if you want them.
  `source` is the service slug given to `createCoreClient`.
- `emit(tx, event)`: `organizationId`, `eventType`, `entityType`, `entityId`, `data`. It checks the
  event type first, so a type missing from the declaration throws now, not at dispatch.
- `AuditLogServiceClient.computeChanges(old, next)` gives the field diff for an UPDATE; it skips
  timestamps and returns `undefined` when nothing else changed — pass it straight through.
- Leave `idempotencyKey` out: the reaper overwrites it with the row id.
- **Every mutation has an actor.** A person or a service account acting for a client is the caller;
  background work acts as the service's own system user. Never leave `userId` empty.

## Three invariants

1. **Inside the transaction**: outbox calls use the same `tx` as the business write. Call them last,
   just before returning from the callback.
2. **No network inside the transaction**: no call to tereo or any other HTTP API between opening and
   committing it — the round trip holds row locks and a connection. Do it before, or after commit.
3. **Outside the transaction**: side effects with no database write (a socket publish, a cache
   invalidation) run after the transaction resolves. A failed one logs and never fails the request.

## Setup

1. **The table**: the service's migration creates `core.core_outbox` from the SDK's `CoreOutbox` Prisma
   model or `outboxTableSql("core.core_outbox")`. The reaper's SQL is hard-coded to its column names —
   never rename them.
2. **The client**: `createCoreClient({ service: "exampleo", redis, outbox: { db: prisma, table:
"core.core_outbox", dispatch } })` once, in `utils/tereo.ts`; `dispatch` is false for `ROLE=api`.
   `getTereo().start()` at boot starts the reaper; `stop()` on shutdown.
3. **The roles**: the service's tereo declaration asks for `audit_writer` and `webhook_publisher`
   (`service.access.roles`); a tereo admin approves them. Without them every send is rejected.

## Adding a new event type

1. Declare it in `src/definitions/` (the service's tereo declaration), named
   `exampleo.<resource>.<verb>` (`exampleo.project.archived`), with a description.
2. Regenerate the provisioning document — `npm run tereo:provisioning` — and commit both. A unit test
   fails when the document is stale.
3. Use it in `getTereo().outbox.emit(tx, { eventType: "…" })`.
4. Document it in the OpenAPI `webhooks:` section (see the `openapi` skill).

Removing or renaming an event type that subscribers rely on is a breaking change: a `major` version
plan.

## Reaper behaviour

Defaults: `pollIntervalMs` 1000, `batchSize` 100, `maxAttempts` 100, `retryBaseMs` 2000,
`maxBackoffMs` 30 min, `claimTtlMs` 5 min. Sequential within a batch, oldest first. A permanent
rejection (a 4xx other than 401, 408, 409, 429) dead-letters at once; watch for
`outbox.dead_letter` logs. **Replay**: clear `dead_lettered_at`, set `attempts = 0` and
`next_attempt_at = NOW()`. `processBatch()` is public — tests call it to drain the outbox
deterministically.

## Delivery semantics

- **At-least-once, deduplicated by tereo** for 24 hours.
- **Unordered.** A `created` and an `updated` for the same entity can arrive in either order;
  subscribers must tolerate it.

## Don't

- **Don't call `outbox.audit` / `outbox.emit` outside a transaction.** If there is no paired write
  (rare), open a transaction just for the record.
- **Don't use `audit.log` / `webhooks.emit` (or the `Async` variants) for state-changing writes.**
  They are best-effort and bypass the outbox; the reaper is their real caller.
- **Don't open `prisma.$transaction` directly in a controller** — use the transaction helper.
- **Don't emit an event type that isn't declared.**
- **Don't add audit entries or events to read endpoints.**

## Common gotchas

- **A rolled-back transaction leaves no outbox row** — keep a test that asserts it.
- **Tests read the outbox, not tereo**: a mutation's test checks the `core.core_outbox` row
  (`destination`, `payload.eventType`, `payload.userId`) filtered on the test's own organization, or
  drains it with `processBatch()` and checks what tereo received.
- **`userId` must be a UUID tereo knows**; tereo answers 400 for an unknown user or organization and
  the row dead-letters.
