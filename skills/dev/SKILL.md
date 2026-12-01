---
name: dev
description: <project> dev command reference. Use when starting the project locally, managing the Docker stack, running tests, building packages, running Prisma (generate, migrations, seed), or running the format/lint/import-order checks before a PR.
---

<!--
TEMPLATE. Copy to `.claude/skills/dev/SKILL.md` and fill every "project:" comment block and every
`<placeholder>`; delete a section that doesn't apply (a library has no Docker stack or Prisma).
Keep the rest of the wording identical so a diff against the standards repo shows only real drift.
Delete this comment once filled in.
-->

# <project> Dev Commands

Everything is a root npm script, an Nx target from a `packages/*/project.json`, Docker Compose, or
Prisma run inside the service package. Commands below say which directory they run from.

<!-- project: name any project CLI (`npm run cli -- <command>`) or say there is none. -->

## Quick Reference

| Task                       | Command                                               | Run from |
| -------------------------- | ----------------------------------------------------- | -------- |
| Install                    | `npm install`                                         | root     |
| Format (fix / check)       | `npm run format` / `npm run format:check`             | root     |
| Import order (fix / check) | `npm run sort-imports` / `npm run sort-imports:check` | root     |
| Lint                       | `npm run lint`                                        | root     |
| Type-check every package   | `npm run check`                                       | root     |
| Create a version plan      | `npm run version-plan`                                | root     |

<!-- project: add the rows this repo has, e.g.
| Start Postgres + Redis only | `docker compose up -d postgres redis` | root |
| Start the whole stack | `docker compose up` | root |
| Run the service locally (watch) | `npm run dev` | `packages/<service>` |
| Run the UI's dev server (:<ui-port>) | `npm run dev` | `packages/<ui>` |
| Unit tests (no database, Redis or server) | `npm run test:unit` | `packages/<service>` |
| Integration tests against local Postgres/Redis | `npm run test:int` | `packages/<service>` |
| One test file | `npx vitest run --project int <path>` | `packages/<service>` |
| Tests by tag | `npm run test:local -- --tags-filter "<expr>"` | `packages/<service>` |
| The suite in isolated Docker stacks | `docker/test/run.sh` | root |
| Regenerate the Prisma client | `npx prisma generate` | `packages/<service>` |
| Create a migration (don't apply yet) | `npm run db:migrate -- --name <name>` | `packages/<service>` |
| Apply migrations | `npm run db:migrate:deploy` | `packages/<service>` |
| Lint / re-bundle the OpenAPI spec | `npm run openapi:lint` / `npm run openapi:build` | `packages/<service>` |
| Regenerate the tereo provisioning document | `npm run tereo:provisioning` | `packages/<service>` |
-->

## Root npm scripts (`package.json`)

| Script                                | Runs                                                                           |
| ------------------------------------- | ------------------------------------------------------------------------------ |
| `format` / `format:check`             | Prettier over every package's source                                           |
| `lint`                                | ESLint, then each workspace's own `lint` script if it has one                  |
| `sort-imports` / `sort-imports:check` | `scripts/sort-imports.ts` — single-line imports longest first, then multi-line |
| `check`                               | `nx run-many -t check` (`tsc --noEmit` in every package)                       |
| `version-plan`                        | `nx release plan` — writes a file under `.nx/version-plans/`                   |

## Nx targets

Run with `npx nx run <project>:<target>`, or across projects with `npx nx run-many -t <target>`.

<!-- project: a table of each project and its targets (build, check, dev, test, test:unit,
test:docker, docker, clean, …). -->

## When to Use What

### Starting development

<!-- project: the exact sequence from a fresh clone to a running service, with host ports, e.g.

```sh
npm install
docker compose up -d postgres redis                      # host ports <pg-port> / <redis-port>
cp packages/<service>/.env.example packages/<service>/.env
cd packages/<service>
npx prisma generate && npx prisma migrate deploy
npm run dev                                              # http://localhost:<port>
```

Then: how to run the whole stack in Docker, which host ports are overridable and by which env vars,
how the service reaches tereo locally, and any first-boot step. -->

### Running tests

- Unit tests need no `.env`, database, Redis or server.
- Integration tests use a **separate** database and Redis db, never the dev ones, and start their own
  server — stop the dev server first if it holds the port.
- While working, run the focused tests (one file, or a tag expression); the full suite runs in CI, or
  once at the end.
- Details: the `test` skill.

<!-- project: the test database and Redis db names, the override env vars (`TEST_DATABASE_URL`,
`TEST_REDIS_URL`, `TEST_PORT`), and how to run the isolated Docker suite. -->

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

<!-- project: any extra CI job (e2e, a UI route check, a docs build). -->

### Docker management

| Command                                           | Purpose                                                  |
| ------------------------------------------------- | -------------------------------------------------------- |
| `docker compose up -d postgres redis`             | Backing services for `npm run dev`                       |
| `docker compose up` / `docker compose up --build` | Whole stack / rebuild the image first                    |
| `docker compose logs -f <service>`                | Tail the service                                         |
| `docker compose down`                             | Stop, keep data                                          |
| `docker compose down -v`                          | Stop **and delete** the database and volumes — ask first |

### Troubleshooting

- `.env not found at …` from vitest → copy `.env.example` to `.env` in the service package.
- `EADDRINUSE` on the service's port in tests → a dev server or the compose container is still running.
- Prisma client out of date (missing model/field types) → `npx prisma generate`.

<!-- project: add this repo's known failure modes and their fixes. -->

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
