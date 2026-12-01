# Configuration

Every setting is an environment variable, read once at start by `src/env.ts` (Zod). An invalid
value stops the process with a message naming it; an empty value counts as unset. `.env` in the
package is read for local runs (`src/preload.ts`).

## Required

| Variable              | Meaning                                                                                                                                  |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`        | Postgres connection string                                                                                                               |
| `REDIS_URL`           | Redis connection string; the database index in its path is honoured                                                                      |
| `TEREO_URL`           | Tereo's base URL, as this service reaches it                                                                                             |
| `TEREO_CLIENT_SECRET` | This service's secret; Tereo has the same value under the name `tereo-provisioning.json`'s `secretFrom` gives (`EXAMPLEO_CLIENT_SECRET`) |
| `REQUEST_HANDLER_KEY` | 32+ characters; encrypts the tokens the SDK's request handler keeps in Redis                                                             |
| `ENCRYPTION_KEYS`     | `<id>:<32 bytes, base64>`, comma-separated: every key that may still open a sealed value                                                 |
| `ENCRYPTION_KEY_ID`   | The id in `ENCRYPTION_KEYS` that seals new values                                                                                        |
| `CURSOR_KEYS`         | `<id>:<32 bytes, base64>`, comma-separated: every key that may still verify a list cursor                                                |
| `CURSOR_KEY_ID`       | The id in `CURSOR_KEYS` that signs new list cursors                                                                                      |

To rotate the encryption key, add the new key to `ENCRYPTION_KEYS`, deploy, point
`ENCRYPTION_KEY_ID` at it, deploy; values sealed under the old key keep opening until they are
written again (`needsReseal` in `src/utils/encryption.ts`). Remove the old key only once nothing
sealed under it remains.

Cursor keys rotate the same way with `CURSOR_KEYS` and `CURSOR_KEY_ID`. A cursor names the key
that signed it, so cursors already handed out keep working while their key stays in `CURSOR_KEYS`.
Removing a key ends only the paging that was under way with it: the client starts the list again.

## Process

| Variable                            | Default                                   | Meaning                                                                                                      |
| ----------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `NODE_ENV`                          | `development` (`production` in the image) | `production` logs JSON and refuses unsafe settings                                                           |
| `ROLE`                              | `all`                                     | `api` (HTTP and sockets), `worker` (jobs) or `all` (both, for local runs and small installs)                 |
| `PORT`                              | `4041`                                    | The API's port                                                                                               |
| `WORKER_HEALTH_PORT`                | `4042`                                    | A worker's `/health/live` and `/health/ready`                                                                |
| `LOG_LEVEL`                         | `info`                                    | `fatal` … `trace`, or `silent`                                                                               |
| `SHUTDOWN_TIMEOUT_SECONDS`          | `25`                                      | On SIGTERM, how long draining may take before the process exits anyway; keep it below the pod's grace period |
| `TRUST_PROXY`                       | `false`                                   | Express `trust proxy`: a hop count, a CIDR list or `false`; `true` is refused in production                  |
| `CORS_ORIGINS`                      | none                                      | Browser origins allowed to call the API and open the socket, comma-separated. Never credentialed             |
| `TEREO_CLIENT_ID`                   | `exampleo`                                | This service's client id in Tereo                                                                            |
| `TEREO_INTROSPECTION_CACHE_SECONDS` | `60`                                      | How long a token Tereo accepted is trusted before asking again (0–300)                                       |

<!-- @ui-start -->

## UI

| Variable       | Default                     | Meaning                                                                                                                                                    |
| -------------- | --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `UI_DIST_PATH` | `packages/exampleo-ui/dist` | The UI build served at `/`; skipped with a log line when absent                                                                                            |
| `UI_CLIENT_ID` | none                        | The UI's login client in Tereo, published at `/ui-config.json`; unset, that answers 404 and the UI cannot sign anyone in                                   |
| `UI_TEREO_URL` | `TEREO_URL`                 | Tereo as browsers reach it, published at `/ui-config.json` and allowed in the UI's content security policy; set it when `TEREO_URL` is an internal address |

<!-- @ui-end -->

## Database

| Variable                       | Default  | Meaning                                                                           |
| ------------------------------ | -------- | --------------------------------------------------------------------------------- |
| `DB_POOL_MAX`                  | `10`     | Connections per process                                                           |
| `DB_STATEMENT_TIMEOUT_MS`      | `30000`  | `statement_timeout` of every connection; a query past it is a `503 query_timeout` |
| `DB_LONG_STATEMENT_TIMEOUT_MS` | `600000` | What retention and partition jobs raise it to, in their own transaction           |

## Limits

| Variable                         | Default | Meaning                                                      |
| -------------------------------- | ------- | ------------------------------------------------------------ |
| `RATE_LIMIT_PER_SECOND`          | `50`    | Requests per second per caller, counted in Redis across pods |
| `RATE_LIMIT_PRE_AUTH_PER_SECOND` | `100`   | Requests per second per IP on `/v1`, before authentication   |
| `IDEMPOTENCY_KEY_TTL_HOURS`      | `24`    | How long an `Idempotency-Key` and its response are kept      |
| `SOCKET_MAX_PER_USER`            | `10`    | Sockets one user may hold on one pod                         |
| `SOCKET_MAX_PER_POD`             | `10000` | Sockets one pod holds                                        |
| `SOCKET_RECHECK_INTERVAL_MS`     | `60000` | How often a pod asks Tereo again about its sockets' tokens   |

## Jobs and retention

| Variable                            | Default   | Meaning                                                          |
| ----------------------------------- | --------- | ---------------------------------------------------------------- |
| `REALTIME_POLL_INTERVAL_MS`         | `250`     | How often the worker relays committed socket messages            |
| `IDEMPOTENCY_CLEANUP_INTERVAL_MS`   | `600000`  | How often expired idempotency keys are deleted                   |
| `RETENTION_INTERVAL_MS`             | `3600000` | How often the partition and outbox retention jobs run            |
| `REALTIME_OUTBOX_RETENTION_HOURS`   | `1`       | Unsent socket messages older than this are deleted               |
| `OUTBOX_DEAD_LETTER_RETENTION_DAYS` | `30`      | Dead-lettered Tereo outbox rows older than this are deleted      |
| `PROJECT_ACTIVITY_RETENTION_MONTHS` | `12`      | Monthly activity partitions that ended this long ago are dropped |
| `HOMEPAGE_CHECK_INTERVAL_MS`        | `60000`   | How often the worker checks due project homepages                |
| `HOMEPAGE_RECHECK_HOURS`            | `24`      | How old a homepage check may get before it runs again            |

## Telemetry

Read by OpenTelemetry itself, before `.env` is loaded, so set them in the real environment:
`OTEL_EXPORTER_OTLP_ENDPOINT` (traces are exported only when it, or
`OTEL_EXPORTER_OTLP_TRACES_ENDPOINT`, is set), `OTEL_SERVICE_NAME` (default `exampleo`), and the
other standard `OTEL_*` variables. Logs carry `trace_id` and `span_id` while a span is active.
