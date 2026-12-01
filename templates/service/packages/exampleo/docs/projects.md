# Projects

The one resource of the template. Routes are in `src/routes/v1/projects/`, the spec in
`openapi/paths/projects/`.

| Route                                        | Permission                  |
| -------------------------------------------- | --------------------------- |
| `GET /v1/projects`                           | `exampleo.projects.read`    |
| `POST /v1/projects`                          | `exampleo.projects.write`   |
| `GET /v1/projects/{id}`                      | `exampleo.projects.read`    |
| `PATCH /v1/projects/{id}`                    | `exampleo.projects.write`   |
| `POST /v1/projects/{id}/archive`, `/restore` | `exampleo.projects.archive` |
| `GET /v1/projects/{id}/activity`             | `exampleo.projects.read`    |

Permissions are hierarchical: `archive` includes `write`, which includes `read`.

## Behaviour

- **Organizations**: every project belongs to the organization in the creating token; another
  organization's project is a 404.
- **Archive, never delete**: an archived project is left out of lists unless
  `includeArchived=true`, and refuses changes (`409 resource_archived`) until restored.
- **Actors**: `createdBy` and `updatedBy` are Tereo user ids (a person, or the service account a
  client acts as). There is no foreign key: users live in Tereo.
- **Lists** are cursor-paginated: `limit` (1–200, default 50), `sort` (`createdAt` or `name` for
  projects, `createdAt` for activity), `sortDir` and an opaque, signed `cursor`. The answer is
  `{ data, hasMore, limit, nextCursor, prevCursor }`: `nextCursor` reads the page after,
  `prevCursor` the page before. A cursor read with another `sort`, `sortDir` or filters, or on
  another list, is `400 invalid_cursor`. Projects give `total` with `includeTotal=true` (an
  organization's projects are few enough to count); activity doesn't, as it grows without bound.
- **Filters** (`filter[<field>]`, operator in `filter[<field>_op]`): projects on `name` (`equals`,
  `contains`, `startsWith`), `createdBy` and `changedBy` (anyone in its activity) (`equals`,
  `in`), and `createdAt` (`_gt`, `_gte`, `_lt`, `_lte`); activity on `action` and `userId` (`equals`, `in`).
- **ETags**: `GET` and every write answer with a strong `ETag`; `If-None-Match` gets a 304. A
  write with `If-Match` is refused with 412 when the project changed since; the row is locked
  while the check and the write run, so two writers cannot both pass it.
- **Idempotency-Key** on the `POST` routes: the first request with a key runs and its response is
  kept for `IDEMPOTENCY_KEY_TTL_HOURS`; a retry with the same key and request gets it again, on
  any pod, marked `Idempotent-Replayed: true`.
- **API token**: `apiToken` is write-only. It is sealed with AES-256-GCM under the current key of
  `ENCRYPTION_KEYS`, bound to the project's id, and only `hasApiToken` is ever returned.
- **Homepage**: `homepageUrl` must be `http(s)` with no credentials and no private or loopback
  address. The worker's `homepageCheck` job sends it a `HEAD` request through
  `src/utils/ssrfGuard.ts`, which resolves the host, refuses private, loopback, link-local and
  metadata addresses (after DNS and on every redirect), and connects only to the address it
  checked. The result is `homepageStatus`: `reachable`, `unreachable` or `blocked`. The fetch uses
  Node's HTTP client rather than `@dianemo/core`, whose clients are per vendor API with a known
  base URL and rate limit; a user's arbitrary URL is neither.

## Side effects of a change

In the change's own transaction (`withTransaction`):

1. An `exampleo.project_activity` row (who, what, when).
2. A Tereo audit entry and a webhook event, through the SDK's outbox: `exampleo.project.created`,
   `.updated`, `.archived`, `.restored`.
3. A realtime hint (`project.changed`), see [realtime](realtime.md).

After commit, the project's cached copy is dropped on every pod (a Redis pub/sub broadcast,
`src/utils/cacheBroadcast.ts`).

## Activity and retention

`project_activity` is range-partitioned by month on `created_at`. The `projectActivityPartitions`
job (and every API pod at start) keeps this month and the next three, and drops whole partitions
older than `PROJECT_ACTIVITY_RETENTION_MONTHS`. A later Prisma migration that touches this table
emits a statement resetting its primary key, which Postgres refuses on a partitioned table: delete
only that statement.

## Jobs

| Job                         | Runs                                    | Safe on many workers because                             |
| --------------------------- | --------------------------------------- | -------------------------------------------------------- |
| `realtimeRelay`             | every `REALTIME_POLL_INTERVAL_MS`       | rows are claimed with `FOR UPDATE SKIP LOCKED`           |
| `homepageCheck`             | every `HOMEPAGE_CHECK_INTERVAL_MS`      | projects are claimed with `FOR UPDATE SKIP LOCKED`       |
| `idempotencyKeyCleanup`     | every `IDEMPOTENCY_CLEANUP_INTERVAL_MS` | `pg_try_advisory_xact_lock`: one pod runs, the rest skip |
| `projectActivityPartitions` | every `RETENTION_INTERVAL_MS`           | the same advisory lock pattern                           |
| `outboxRetention`           | every `RETENTION_INTERVAL_MS`           | deletes by age; a second pod finds nothing left          |

Long-running statements in these jobs raise `statement_timeout` for their own transaction to
`DB_LONG_STATEMENT_TIMEOUT_MS`.
