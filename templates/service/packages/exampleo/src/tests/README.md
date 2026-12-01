# Server tests

`src/tests` mirrors `src/`. A source path tells you which test file covers it, and a test's path
tells you what it covers. `src/tests/conventions/testLayout.unit.test.ts` enforces every rule below
and lists the offending paths when one breaks.

## Where files go

| Source                                         | Test                                                               |
| ---------------------------------------------- | ------------------------------------------------------------------ |
| router folder `routes/v1/projects/project/`    | `routes/v1/projects/project/project.test.ts`                       |
| root router `routes/index.ts`                  | `routes/routes.test.ts` (e.g. `routes/routes.permissions.test.ts`) |
| module `utils/cursor.ts`                       | `utils/cursor.unit.test.ts`                                        |
| job `jobs/<job>.ts`                            | `jobs/<job>.test.ts`                                               |
| entry points `index.ts`, `app.ts`, `worker.ts` | `index.test.ts`, `app.test.ts`, `worker.test.ts`                   |
| behaviour spanning several routes              | `flows/<area>/<flow>.test.ts` (one folder per area, not nested)    |
| checks on the repo's own conventions           | `conventions/<name>.unit.test.ts`                                  |

Not tests: `setup/` (`globalSetup.ts`, `testEnv.ts`, `tags.ts`), `support/` (shared helpers;
`support/pure/` holds those with no database, server, Redis or Tereo), `fixtures/` (static data:
the test provisioning document, the test clients' secrets, a stand-in UI build).

A test that exercises one route belongs to that route even if it sets up state through others.
`flows/` is for tests whose subject is a sequence across routes or processes.

## Filenames

```
<base>[.<aspect>][.<method>][.unit].test.ts
```

- `<base>`: the router folder's name or the source file's name, camelCase as in `src/`.
- `.unit`: pure; no database, server, Redis, Tereo or outside network; a loopback listener the test
  itself starts and closes is fine. Absent means `int`.
- `<aspect>`, from the list in `setup/tags.ts`:

  | Aspect        | Holds                                                        |
  | ------------- | ------------------------------------------------------------ |
  | `validation`  | input and schema checks                                      |
  | `permissions` | route-specific authorization (organization scope, ownership) |
  | `races`       | concurrency and lock-order behaviour                         |
  | `audit`       | audit entries and outbox events a mutation produces          |
  | `limits`      | quotas, size caps, rate limits, pagination bounds            |
  | `errors`      | error mapping and failure paths                              |

- `<method>`: `get`, `post`, `put`, `patch` or `delete`; only as the last-resort split below.
- A file without an aspect holds the main behaviour. Add aspect files only when the main file would
  pass the cap, or when the aspect is a distinct tier (`.validation.unit`).

## Size cap

No `.ts` file under `src/tests` (test or support, `fixtures/` excepted) exceeds 800 lines. Split by
aspect; if one aspect still exceeds it, split by method (`project.validation.patch.unit.test.ts`).
A file that still cannot fit is listed in `conventions/oversize.ts` with its path, a line ceiling and
a reason.

## Projects

| Project | Includes                | Setup                                                       | Files       |
| ------- | ----------------------- | ----------------------------------------------------------- | ----------- |
| `unit`  | `**/*.unit.test.ts`     | none: an unreachable database, Redis and Tereo              | in parallel |
| `int`   | every other `*.test.ts` | `globalSetup`: migrates, waits for Tereo, starts one server | serial      |

`int` runs against the stack in `docker-compose.test.yml`: Postgres, Redis and the released Tereo
image, provisioned with Exampleo's document and the test document
(`fixtures/tereo-test-provisioning.json`, generated from `support/pure/testClients.ts`).

A `.unit` file must not import any of these: `utils/db/`, `utils/redis.ts`, the entry points
`app.ts`, `index.ts` and `worker.ts`, `setup/` (only `setup/tags.ts` is allowed) and `support/` (only
`support/pure/` is allowed). The check covers direct imports only.

## Auth in tests

There is no test mode. Every token is a real Tereo token, from `getClientToken(name)`
(`support/principals.ts`): a `client_credentials` grant for one of the test clients the test
document declares, each an integration bound to Tereo's default organization that acts as its own
service-account user and holds one role:

| Client     | Permission                  |
| ---------- | --------------------------- |
| `reader`   | `exampleo.projects.read`    |
| `writer`   | `exampleo.projects.write`   |
| `archiver` | `exampleo.projects.archive` |
| `none`     | none                        |

`routes/routes.permissions.test.ts` walks every operation in the OpenAPI spec and checks 401
without a token, 403 for `none`, and that a client holding exactly the operation's permission gets
through. A new route needs no generic 401/403 test, but does need a `.permissions` test for its own
rules.

## Tags

Declared in `setup/tags.ts`. File-level tags go at the top of the file, one per line:

```ts
// @module-tag int
// @module-tag projects
```

| Tag        | Kind   | Description                                              |
| ---------- | ------ | -------------------------------------------------------- |
| `unit`     | tier   | Runs with no database, Redis or server                   |
| `int`      | tier   | Runs against the real server, Postgres, Redis and Tereo  |
| `projects` | area   | Projects                                                 |
| `realtime` | area   | Sockets and the realtime relay                           |
| `platform` | area   | Health, status, auth wiring, UI, startup and conventions |
| `race`     | detail | Concurrent requests or processes                         |
| `job`      | detail | Background jobs                                          |
| `security` | detail | Security properties and attack paths                     |
| `slow`     | detail | Takes long; raises the test timeout                      |

Exactly one tier tag per file, matching `.unit`. At least one area tag; the first is the primary
one, and it must be the one the path requires (`AREA_BY_PATH` in `tags.ts`).

## Side effects

The reaper deletes an outbox row once Tereo has taken it, so tests read `core.test_outbox_log`, a
copy of every insert that `globalSetup` installs with a trigger, through `outboxRowsFor(entityId)`
(`support/outboxLog.ts`). Each row carries the id of the transaction that wrote it; compare it with
`projectXid(id)` to show the record was written in the change's own transaction.

## Commands

```sh
npm run test:unit                                     # unit project; nothing needed
npm run test:stack:up                                 # repo root: Postgres, Redis, Tereo
npm run test:int                                      # int project, against that stack
npm run test:local -- --tags-filter "projects"        # any tag expression, both projects
npx vitest --list-tags
npm run test:int                                      # repo root: brings the stack up and down itself
```
