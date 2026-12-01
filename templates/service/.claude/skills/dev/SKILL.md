---
name: dev
description: Exampleo dev command reference. Use when starting the project locally, managing the Docker stack, running tests, building packages, running Prisma (generate, migrations, seed), or running the format/lint/import-order checks before a PR.
---

# Exampleo Dev Commands

Everything is a root npm script, an Nx target from a `packages/*/project.json`, Docker Compose, or
Prisma run inside the service package. Commands below say which directory they run from.

There is no project CLI.

## Quick Reference

| Task                       | Command                                               | Run from |
| -------------------------- | ----------------------------------------------------- | -------- |
| Install                    | `npm install`                                         | root     |
| Format (fix / check)       | `npm run format` / `npm run format:check`             | root     |
| Import order (fix / check) | `npm run sort-imports` / `npm run sort-imports:check` | root     |
| Lint                       | `npm run lint`                                        | root     |
| Type-check every package   | `npm run check`                                       | root     |
| Create a version plan      | `npm run version-plan`                                | root     |

| Start Postgres, Redis and Tereo | `docker compose up -d postgres redis tereo` | root |
| Start the whole stack (API, worker, Tereo) | `docker compose up --build` | root |
| Run the service locally (watch) | `npm run dev` | `packages/exampleo` |
| Unit tests (no database, Redis or server) | `npm run test:unit` | root or `packages/exampleo` |
| SDK type tests | `npm run test:types` | root |
| Integration tests, stack up and down included | `npm run test:int` | root |
| Start / stop the test stack | `npm run test:stack:up` / `npm run test:stack:down` | root |
| Integration tests against a running test stack | `npm run test:int` | `packages/exampleo` |
| One test file | `npx vitest run --project int <path>` | `packages/exampleo` |
| Tests by tag | `npm run test:local -- --tags-filter "<expr>"` | `packages/exampleo` |
| Regenerate the Prisma client | `npm run prisma:generate` | root |
| Create a migration (don't apply yet) | `npm run db:migrate -- --name <name>` | `packages/exampleo` |
| Apply migrations | `npm run db:migrate:deploy` | `packages/exampleo` |
| Lint / re-bundle the OpenAPI spec | `npm run openapi:lint` / `npm run openapi:build` | `packages/exampleo` |
| Regenerate the Tereo provisioning documents | `npm run tereo:provisioning` | `packages/exampleo` |
| Lint the Helm chart | `npm run helm:lint` | root |
| Docker smoke test | `npm run docker:smoke` | root |

## Root npm scripts (`package.json`)

| Script                                | Runs                                                                           |
| ------------------------------------- | ------------------------------------------------------------------------------ |
| `format` / `format:check`             | Prettier over every package's source                                           |
| `lint`                                | ESLint, then each workspace's own `lint` script if it has one                  |
| `sort-imports` / `sort-imports:check` | `scripts/sort-imports.ts` — single-line imports longest first, then multi-line |
| `check`                               | `nx run-many -t check` (`tsc --noEmit` in every package)                       |
| `version-plan`                        | `nx release plan` — writes a file under `.nx/version-plans/`                   |

## Nx targets

Run with `npx nx run Exampleo:<target>`, or across projects with `npx nx run-many -t <target>`.

| Project            | Targets                                                      |
| ------------------ | ------------------------------------------------------------ |
| `exampleo`         | `generate`, `build`, `check`, `dev`, `test:unit`, `test:int` |
| `@exampleo-io/sdk` | `build`, `check`, `test:unit`, `test:types`                  |

<!-- @ui-start -->

`exampleo-ui` has `dev`, `build`, `check` (types and the reserved-route test), `lint` and
`test:unit`; `exampleo-e2e` has `e2e`, `e2e:browsers` and `check`.

<!-- @ui-end -->

## When to Use What

### Starting development

```sh
npm install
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
applies the migrations, then the app image (`runtime`) runs the API on 4041 and a worker. Host ports move with `EXAMPLEO_POSTGRES_PORT`, `EXAMPLEO_REDIS_PORT`, `TEREO_PORT` and
`EXAMPLEO_PORT`. Tereo applies `packages/exampleo/tereo-provisioning.json` at start; its admin UI
on :4031 logs a setup token on first start (`docker compose logs tereo | grep "not set up"`).

### Running tests

- Unit tests need no `.env`, database, Redis or server.
- Integration tests use a **separate** database and Redis db, never the dev ones, and start their own
  server — stop the dev server first if it holds the port.
- While working, run the focused tests (one file, or a tag expression); the full suite runs in CI, or
  once at the end.
- Details: the `test` skill.

The test stack (`docker-compose.test.yml`) has its own Postgres database `exampleo_test` on 5472,
Redis on 6419 (the tests use db 1) and Tereo on 4031; the suite's server listens on 4041.
`TEST_DATABASE_URL`, `TEST_REDIS_URL`, `TEST_TEREO_URL` and `TEST_PORT` point it elsewhere.

### After Prisma schema changes

1. Edit `prisma/schema.prisma`.
2. `npm run db:migrate -- --name <what_changed>` — creates the migration without applying it.
3. Edit the generated SQL only where Prisma can't express something: append raw SQL for range
   partitioning, partial/opclass indexes and CHECK constraints. On a partitioned table delete the
   PK-reset statement Prisma emits — only that statement.
4. `npm run db:migrate:deploy`, then `npx prisma generate` if the client didn't regenerate. The test
   database is migrated by the test setup on the next run.

### After changing permissions, roles or event types

Regenerate the service's tereo provisioning document (`npm run tereo:provisioning`) and commit it with
the source; a unit test fails when it is stale.

### Before creating a PR

The same checks CI runs:

1. `npm run format` (then `npm run format:check`)
2. `npm run sort-imports` (then `npm run sort-imports:check`)
3. `npm run lint`
4. `npm run check`
5. `npm run openapi:lint` if a spec changed (`npm run openapi:build` to re-bundle)
6. The unit tests and the focused integration tests
7. `npm run version-plan` if a released package changed — commit the file in `.nx/version-plans/`.
   A breaking change is a `major` plan, even before 1.0.

- `npm run readme:check`: every ```ts block in a README type-checks and runs against the built
  packages.
- `npm run pack:check`: what `npm pack` would ship for `@exampleo-io/sdk`.
- `npm run helm:lint` and `npm run docker:smoke`.

### Docker management

| Command                                           | Purpose                                                  |
| ------------------------------------------------- | -------------------------------------------------------- |
| `docker compose up -d postgres redis`             | Backing services for `npm run dev`                       |
| `docker compose up` / `docker compose up --build` | Whole stack / rebuild the image first                    |
| `docker compose logs -f exampleo`                 | Tail the service                                         |
| `docker compose down`                             | Stop, keep data                                          |
| `docker compose down -v`                          | Stop **and delete** the database and volumes — ask first |

### Troubleshooting

- `.env not found at …` from vitest → copy `.env.example` to `.env` in the service package.
- `EADDRINUSE` on the service's port in tests → a dev server or the compose container is still running.
- Prisma client out of date (missing model/field types) → `npx prisma generate`.

- `Timed out waiting for Tereo` in the int setup → the test stack is down: `npm run test:stack:up`.
- `ETARGET` from `npm install` → this machine refuses packages published in the last day; use a
  range whose floor is older.
- After changing permissions or event types, `definitions/tereoDeclaration.unit.test.ts` fails
  until `npm run tereo:provisioning` regenerates the documents; restart the test stack's Tereo so
  it applies them.

## Prisma and destructive database commands

Prisma detects when an AI agent runs it and refuses destructive commands — `prisma migrate reset`,
`prisma db push --force-reset`, `prisma db push --accept-data-loss` — with a message telling the agent
to stop and ask. The override is the `PRISMA_USER_CONSENT_FOR_DANGEROUS_AI_ACTION` env var.

**Never set that variable on your own judgment, and never work around the guard** — no `DROP SCHEMA`
through `psql`, no `docker compose down -v` to get the same effect. Stop and tell the user the exact
command, why you want it, that it irreversibly destroys the data, and which database it would hit
(dev or test). Only if the user then explicitly consents in their own reply may the command be rerun
with the variable set, as Prisma's message describes.

## DO

- Run Prisma and vitest from the service package (Prisma reads `DATABASE_URL` from `.env` there).
- Generate migrations with `--create-only` and review the SQL before applying.
- Run the CI checks before pushing.

## DON'T

- Don't point tests at the dev database.
- Don't run `prisma migrate reset`, `db push --force-reset` or `docker compose down -v` without the
  user's say-so.
