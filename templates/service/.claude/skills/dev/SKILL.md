---
name: dev
description: Exampleo dev command reference. Use when installing, building, starting the project locally, managing the Docker stack, running tests, running Prisma (generate, migrations), or running the pre-PR checks (format, import order, lint, types, licenses, package contents, version plan).
---

# Exampleo Dev Commands

A service repository: the server `exampleo` (`packages/exampleo`, port 4041, a worker's probes
on 4042) and its SDK `@exampleo-io/sdk` (`packages/exampleo-sdk`). There is no project CLI.

<!-- @ui-start -->

The UI is `exampleo-ui` (`packages/exampleo-ui`, dev server on 4040), and its end-to-end tests
are `exampleo-e2e` (`packages/exampleo-e2e`).

<!-- @ui-end -->

Everything is a root npm script, an Nx target from a package's `project.json` or `package.json`,
Docker Compose, or Prisma run inside the service package. Commands say which directory they run
from; "root" is the repository root.

## Setup

```sh
fnm use            # or nvm use; reads .nvmrc (Node 26 for development)
npm ci
```

`engines.node` is pinned to the LTS major for a service (`26.x.x`) and a minimum for a library
(`>=22`); a library's code uses no API newer than that minimum.

## Root Scripts

Every repository has these (standards 4.2, 4.6, 7.1):

| Script                                | Runs                                                                                                |
| ------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `format` / `format:check`             | Prettier                                                                                            |
| `sort-imports` / `sort-imports:check` | `scripts/sort-imports.ts`: single-line imports longest first, then multi-line                       |
| `lint`                                | ESLint                                                                                              |
| `check`                               | `nx run-many -t check` (`tsc --noEmit` per package) and `tsc -p tsconfig.scripts.json`              |
| `license:check`                       | Production dependencies against the license allowlist                                               |
| `build`                               | `nx run-many -t build`                                                                              |
| `test:unit`                           | The `unit` test project(s)                                                                          |
| `test:types`                          | Type tests (`*.test-d.ts`) of the published packages                                                |
| `pack:check`                          | What `npm pack` would ship for each published package, its exports and dependencies (after `build`) |
| `readme:check`                        | Type-checks and runs every ` ```ts ` block in the published packages' READMEs (after `build`)       |
| `version-plan`                        | `nx release plan`: writes a file under `.nx/version-plans/`                                         |

| Script                              | Runs                                                                     |
| ----------------------------------- | ------------------------------------------------------------------------ |
| `prisma:generate`                   | Generates the Prisma client                                              |
| `test:int`                          | The integration suite: brings the test stack up, runs it, brings it down |
| `test:stack:up` / `test:stack:down` | The test stack alone (Postgres, Redis, Tereo)                            |
| `openapi:check`                     | Lints the spec and fails if the committed bundle is stale                |
| `helm:lint` / `docker:smoke`        | The chart lint and the image smoke test                                  |

<!-- @ui-start -->

`e2e:browsers` installs Playwright's Chromium, and `test:e2e` runs the suite in
`packages/exampleo-e2e` against the whole stack.

<!-- @ui-end -->

The scripts in `scripts/` are TypeScript run directly by Node (`node scripts/<name>.ts`): no
`tsx`, no build. The shared ones (`sort-imports.ts`, `check-licenses.ts`, `check-pack.ts`,
`check-readme-examples.ts`, `release-versions.ts`) are identical copies of the standards
repository's `shared/scripts/`; a change goes there first (standards 4.7). Sort specific files with
`node scripts/sort-imports.ts <path>...`.

## Nx Targets

Run with `npx nx run <project>:<target>`, or across projects with `npx nx run-many -t <target>`.

| Project            | Targets                                                      |
| ------------------ | ------------------------------------------------------------ |
| `exampleo`         | `generate`, `build`, `check`, `dev`, `test:unit`, `test:int` |
| `@exampleo-io/sdk` | `build`, `check`, `test:unit`, `test:types`                  |

<!-- @ui-start -->

`exampleo-ui` has `dev`, `build`, `check` (types and the reserved-route test), `lint` and
`test:unit`; `exampleo-e2e` has `e2e`, `e2e:browsers` and `check`.

<!-- @ui-end -->

## Before Creating a PR

CI runs each of these as its own step and fails on any (standards 8):

```sh
npm run format:check && npm run sort-imports:check && npm run lint && npm run check \
  && npm run license:check && npm run build && npm run test:unit && npm run test:types \
  && npm run pack:check && npm run readme:check
```

CI runs `npm run prisma:generate` first, `npm run test:int` after `test:types`, and after
`readme:check`: `npm run openapi:check`, `npm run helm:lint` and `npm run docker:smoke`.
Then `npm run e2e:browsers` and `npm run test:e2e`. <!-- @ui-ignore -->

`npm run format` and `npm run sort-imports` fix what their checks report. Run the focused tests for
what you changed; CI runs the full suite.

A change to a released package needs a version plan: `npm run version-plan`, then commit the file in
`.nx/version-plans/`. A breaking change is `major`, also before 1.0. The PR description comes from
the `pr-description` skill.

A plan is needed for a change to `exampleo` (the `core` group, which versions the image and
chart) or to `@exampleo-io/sdk`. `exampleo-ui` is in the `core` group too. <!-- @ui-ignore -->

## Running Tests

- Unit tests need no `.env`, database, Redis or server.
- While working, run the focused tests (one file, or a tag expression); the full suite runs in CI,
  or once at the end.
- Details: the `test` skill.

```sh
npm run test:unit                                    # root: every unit project
npm run test:types                                   # root: the SDK's type tests
npm run test:int                                     # root: test stack up, suite, down
npx vitest run --project int <path>                  # packages/exampleo, stack up: one file
npm run test:local -- --tags-filter "<expr>"         # packages/exampleo: a tag expression
```

The test stack (`docker-compose.test.yml`) has its own Postgres database `exampleo_test` on 5472,
Redis on 6419 (the tests use db 1) and the released Tereo image on 4031; the suite's server listens
on 4041, so stop the dev server first. `TEST_DATABASE_URL`, `TEST_REDIS_URL`, `TEST_TEREO_URL` and
`TEST_PORT` point it elsewhere.

## Starting Development (services)

```sh
docker compose up -d postgres redis tereo                # host ports 5472 / 6419 / 4031
cp packages/exampleo/.env.example packages/exampleo/.env
npm run prisma:generate && npx nx run @exampleo-io/sdk:build
cd packages/exampleo
npm run db:migrate:deploy
npm run dev                                              # http://localhost:4041
```

<!-- @ui-start -->

The UI, with the server above running:

```sh
npm run dev -w exampleo-ui                               # http://localhost:4040
```

Its dev server forwards `/v1`, `/ws` and `/ui-config.json` to the server (`VITE_EXAMPLEO_URL`,
default `http://localhost:4041`). Sign in with a Tereo user holding `exampleo.projects.*`: Tereo's
first admin comes from its setup screen on :4031; the login client `exampleo-ui` comes from
`packages/exampleo-ui/tereo-dev-client.json`, which `docker-compose.yml` provisions.

End-to-end tests (Chromium, the whole stack built from source on :4043 and Tereo on :4044):

```sh
npm run e2e:browsers                                     # once
npm run test:e2e                                         # up, specs, down
KEEP_E2E_STACK=1 npm run test:e2e                        # keep the stack, then:
npm run e2e -w exampleo-e2e -- --grep "API token"        # one spec against it
```

<!-- @ui-end -->

`docker compose up --build` runs the whole stack from source: the migrate image
(`docker/Dockerfile`'s `migrate` target, which carries the Prisma CLI the app image leaves out)
applies the migrations, then the app image (`runtime`) runs the API on 4041 and a worker. Host
ports move with `EXAMPLEO_POSTGRES_PORT`, `EXAMPLEO_REDIS_PORT`, `TEREO_PORT` and `EXAMPLEO_PORT`.
Tereo applies `packages/exampleo/tereo-provisioning.json` at start; its admin UI on :4031 logs a
setup token on first start (`docker compose logs tereo | grep "not set up"`).

## After Prisma Schema Changes (services)

1. Edit `prisma/schema.prisma`.
2. `npm run db:migrate -- --name <what_changed>`: creates the migration without applying it.
3. Edit the generated SQL only where Prisma can't express something: append raw SQL for range
   partitioning, partial/opclass indexes and CHECK constraints. On a partitioned table delete the
   PK-reset statement Prisma emits, only that statement.
4. `npm run db:migrate:deploy`, then regenerate the client if it didn't. The test setup migrates
   the test database on the next run.

## After Changing Permissions, Roles or Event Types (services)

Regenerate the Tereo provisioning document (`npm run tereo:provisioning`) and commit it with the
source; a unit test fails when it is stale. Restart the test stack's Tereo so it applies it.

## Docker (services)

| Command                                     | Purpose                                                 |
| ------------------------------------------- | ------------------------------------------------------- |
| `docker compose up -d postgres redis tereo` | Backing services for `npm run dev`                      |
| `docker compose up --build`                 | The whole stack, built from source                      |
| `docker compose logs -f exampleo`           | Tail the service                                        |
| `docker compose down`                       | Stop, keep data                                         |
| `docker compose down -v`                    | Stop **and delete** the database and volumes; ask first |

## Troubleshooting

- `pack:check` or `readme:check` says `dist/…` is missing → `npm run build` first.
- `license:check` fails on a new dependency → pick another, or get a maintainer's approval and add
  it to `license-exceptions.json` and `NOTICE`.
- An engine warning on install → use the Node version in `.nvmrc`.
- (services) `.env not found` from vitest → copy `.env.example` to `.env` in the service package.
- (services) `EADDRINUSE` in tests → a dev server or the compose stack holds the test port.
- (services) Missing model or field types → regenerate the Prisma client.

- `Timed out waiting for Tereo` in the int setup → the test stack is down: `npm run test:stack:up`.
- `ETARGET` from `npm install` → this machine refuses packages published in the last day; use a
  range whose floor is older.
- `definitions/tereoDeclaration.unit.test.ts` fails after a permission or event type change → run
  `npm run tereo:provisioning` in `packages/exampleo`.

## Prisma and Destructive Database Commands (services)

Prisma detects when an AI agent runs it and refuses destructive commands (`prisma migrate reset`,
`prisma db push --force-reset`, `prisma db push --accept-data-loss`) with a message telling the
agent to stop and ask. The override is the `PRISMA_USER_CONSENT_FOR_DANGEROUS_AI_ACTION` env var.

**Never set that variable on your own judgment, and never work around the guard**: no
`DROP SCHEMA` through `psql`, no `docker compose down -v` to get the same effect. Stop and tell the
user the exact command, why you want it, that it irreversibly destroys the data, and which database
it would hit (dev or test). Only if the user then explicitly consents in their own reply may the
command be rerun with the variable set, as Prisma's message describes.

## DO

- Run the CI checks before pushing
- Add a version plan for every changed released package
- (services) Run Prisma and vitest from the service package; generate migrations with
  `--create-only` and review the SQL before applying

## DON'T

- Don't publish by hand: releases go through the version-bump PR and `publish.yml`
- Don't edit a shared script in `scripts/` here; change it in the standards repository
- (services) Don't point tests at the dev database
- (services) Don't run `prisma migrate reset`, `db push --force-reset` or `docker compose down -v`
  without the user's say-so
