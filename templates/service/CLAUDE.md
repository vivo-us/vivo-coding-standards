# CLAUDE.md

Guidance for Claude Code when working in this repository.

## Project overview

**Exampleo** keeps an app's projects. It is an app service on
[Tereo](https://github.com/vivo-us/tereo): Tereo signs callers in and decides permissions, and
receives Exampleo's audit entries and webhook events through the SDK's outbox. Each app deploys its
own Exampleo beside its own Tereo.

- `packages/exampleo`: the server, port 4041 (`ROLE=all|api|worker`; a worker's probes on 4042),
  one Postgres database with the schemas `exampleo` and `core` (the Tereo outbox), and Redis.
- `packages/exampleo-sdk`: `@exampleo-io/sdk`, the typed client, event and socket types.
- `packages/exampleo-ui`: the UI, built into the image and served at `/`; dev server on 4040. <!-- @ui-ignore -->

<!-- @type2-start -->

- `packages/exampleo-e2e`: Playwright end-to-end tests of the UI against the whole stack. <!-- @ui-ignore -->

<!-- @type2-end -->

Areas: `projects` (`routes/v1/projects/`, `docs/projects.md`), `realtime` (`websocket/`, the realtime
relay; `docs/realtime.md`), and the platform routes (`health/`, `v1/status/`, `v1/me/`). There are no
design docs yet: each area's page in `docs/` is its spec.

Read [README.md](README.md) first; its _Current state_ section lists what is done and what is not.

## Layout

| Path (`packages/exampleo/`)                                   | Holds                                                                                                    |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `src/preload.ts`, `env.ts`, `app.ts`, `worker.ts`, `index.ts` | Entry files; `preload.ts` is the first import of every entry point                                       |
| `src/telemetry/`                                              | OpenTelemetry, loaded with `node --import`                                                               |
| `src/definitions/`                                            | Permissions, roles and event types; generate `tereo-provisioning.json` from them                         |
| `src/routes/`                                                 | Mirrors the URL: `health/`, `v1/status/`, `v1/projects/…`, and `ui/` last                                |
| `src/middleware/`                                             | `auth.ts` (`requireAuth`, `requirePermission`, `callerOf`), rate limits, idempotency, URI length         |
| `src/websocket/`                                              | socket.io on `/ws`: handshake auth, rooms, caps, token re-checks                                         |
| `src/jobs/`                                                   | Worker jobs, scheduled in `worker.ts`                                                                    |
| `src/utils/db/`                                               | The one `db` object, a file per table; nothing else calls Prisma                                         |
| `src/utils/`                                                  | Errors, validation, logger, transaction and outbox helpers, cache, encryption, SSRF guard, partitions    |
| `src/tests/`                                                  | Mirrors `src/`; `unit` and `int` projects ([src/tests/README.md](packages/exampleo/src/tests/README.md)) |
| `prisma/`, `openapi/`, `docs/`                                | Schema and migrations, the OpenAPI spec, per-area notes                                                  |

At the root: `docker/` (one Dockerfile, two images: `runtime`, the app, and `migrate`, the Prisma
CLI and migrations), `docker-compose.yml` (the whole stack), `docker-compose.test.yml` (the int
tests' Postgres, Redis and Tereo), `charts/exampleo`, `scripts/`.

## Key conventions

- The [VIVO coding standards](https://github.com/vivo-us/vivo-coding-standards) apply in full;
  the `vivo-standards`, `vivo-service` and `vivo-ui` Claude Code plugins carry them as skills
  (`.claude/settings.json`; each skill's description names its section).

<!-- @type1-start -->

- This is a **Type I application** (standards section 12, the `application-types` skill): it runs
  as one pod, holds no credential for an outside system, and reads shared data from Zeteo,
  read-only. `packages/exampleo-sdk` is a private workspace package the server and UI share; it
  isn't published.

<!-- @type1-end -->

- The UI follows the `ui` skill: Bulletproof React, strict feature boundaries, `@kosmeo-ui/react`;
  its tests follow `ui-test`. <!-- @ui-ignore -->
- Every protected route: `requireAuth` once on the router above it (after the public routes),
  `requirePermission(PERMISSIONS.…)` on the route. Permissions are `exampleo.<area>.<level>`,
  `read < write < archive < delete < admin`.
- Mutations run in `withTransaction`: the change, its `project_activity` row, `audit(tx, …)`,
  `emit(tx, …)` and the realtime hint, all on `tx`. No network call inside a transaction.
- Access: every query on projects carries the caller's organization (`utils/db/projects.ts`), and
  `getProjectCached` (`utils/projectCache.ts`) decides whether the caller may see a project; a
  project in another organization is a 404.
- Errors are thrown as the classes in `utils/errors.ts`; a new code goes in `docs/errors.md`
  (a convention test checks).
- Raw SQL names the schema: `"exampleo"."projects"`. There is no `public` schema.
- Jobs must be safe on several worker pods: `FOR UPDATE SKIP LOCKED` claims, an advisory lock, or a
  Redis lock with an expiry.
- Nothing a second pod needs lives in memory or on disk; caches are bounded and invalidated over
  Redis pub/sub.
- Comments only for a non-obvious why (`comments` skill).
- Before a PR: the checks in the `ci` skill, and a version plan for a released package (`releases`).

## Local development

```sh
npm install
docker compose up -d postgres redis tereo                # host ports 5472 / 6419 / 4031
cp packages/exampleo/.env.example packages/exampleo/.env
npm run prisma:generate && npx nx run @exampleo-io/sdk:build
npm run db:migrate:deploy -w exampleo
npm run dev -w exampleo                                  # http://localhost:4041
npm run test:unit                                        # nothing needed
npm run test:int                                         # starts and stops the test stack
npm run test:stack:up                                    # or keep the test stack up (same host ports as dev: stop one first)
npx vitest run --project int <path>                      # one int file, in packages/exampleo, stack up
npm run test:local -w exampleo -- --tags-filter "<expr>" # a tag expression
npm run dev -w exampleo-ui                               # the UI on http://localhost:4040 # @ui-ignore
# @type2-start
npm run test:e2e                                         # the UI in Chromium, whole stack on 4043 (Exampleo) and 4044 (Tereo) # @ui-ignore
# @type2-end
```

## What not to do

- Don't add a test-mode auth shortcut or hand-made tokens: tests use real Tereo tokens of the test
  clients (`src/tests/support/principals.ts`).
- Don't call Tereo, or any HTTP API, inside a transaction; don't send audit entries or events
  after commit by HTTP.
- Don't fetch a user-supplied URL except through `utils/ssrfGuard.ts`.
- Don't return a sealed secret, or log one.
- Don't build from another VIVO repository's checkout: depend on its released image or package.
