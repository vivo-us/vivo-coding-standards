---
name: dev
description: <project> dev command reference. Use when installing, building, starting the project locally, managing the Docker stack, running tests, running Prisma (generate, migrations), or running the pre-PR checks (format, import order, lint, types, licenses, package contents, version plan).
---

<!--
TEMPLATE. Copy to `.claude/skills/dev/SKILL.md`, fill every "project:" comment block and every
`<placeholder>`, and delete what doesn't apply: a library deletes every section whose heading says
"(services)". Keep the rest of the wording identical so a diff against the standards repo shows
only real drift. Delete this comment once filled in.

Two worked fillings, in the VIVO coding standards repository:
- a library: `templates/library/.claude/skills/dev/SKILL.md`
- a service: `templates/service/.claude/skills/dev/SKILL.md`
-->

# <project> Dev Commands

<!-- project: one paragraph — what the repo holds (a library: its published packages; a service:
the server, its SDK, UI and end-to-end packages, ports), and any project CLI
(`npm run cli -- <command>`) or "There is no project CLI." -->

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

<!-- project: the rows this repo adds, e.g. for a service
| `test:int` | The integration suite: brings the test stack up, runs it, brings it down |
| `test:stack:up` / `test:stack:down` | The test stack alone (Postgres, Redis, Tereo) |
| `prisma:generate` | Generates the Prisma client |
| `openapi:check` | Lints the spec and fails if the committed bundle is stale |
| `helm:lint` / `docker:smoke` | The chart lint and the image smoke test |
| `test:e2e` | The Playwright suite in `packages/<service>-e2e` |
-->

The scripts in `scripts/` are TypeScript run directly by Node (`node scripts/<name>.ts`): no
`tsx`, no build. The shared ones (`sort-imports.ts`, `check-licenses.ts`, `check-pack.ts`,
`check-readme-examples.ts`, `release-versions.ts`) are identical copies of the standards
repository's `shared/scripts/`; a change goes there first (standards 4.7). Sort specific files with
`node scripts/sort-imports.ts <path>...`.

## Nx Targets

Run with `npx nx run <project>:<target>`, or across projects with `npx nx run-many -t <target>`.

<!-- project: a table of each project and its targets (build, check, dev, generate, test:unit,
test:types, test:int, …). -->

## Before Creating a PR

CI runs each of these as its own step and fails on any (standards 8):

```sh
npm run format:check && npm run sort-imports:check && npm run lint && npm run check \
  && npm run license:check && npm run build && npm run test:unit && npm run test:types \
  && npm run pack:check && npm run readme:check
```

<!-- project: the steps this repo adds, in its CI's order (a service: `prisma:generate` first, then
`test:int`, `openapi:check`, `helm:lint`, `docker:smoke`, and `test:e2e` with a UI). -->

`npm run format` and `npm run sort-imports` fix what their checks report. Run the focused tests for
what you changed; CI runs the full suite.

A change to a released package needs a version plan: `npm run version-plan`, then commit the file in
`.nx/version-plans/`. A breaking change is `major`, also before 1.0. The PR description comes from
the `pr-description` skill.

<!-- project: which packages need a plan (a library: each published package; a service: the
`core` group, the server and UI, which versions the image and chart, and each published package). -->

## Running Tests

- Unit tests need no `.env`, database, Redis or server.
- While working, run the focused tests (one file, or a tag expression); the full suite runs in CI,
  or once at the end.
- Details: the `test` skill.

<!-- project: the commands, e.g. `npx vitest run <path>` for one file. A service adds: the
integration tests run against a test stack (`docker-compose.test.yml`: Postgres with the test
database, Redis, the released Tereo image) on ports apart from the dev ones, never the dev
database; the override variables (`TEST_DATABASE_URL`, `TEST_REDIS_URL`, `TEST_TEREO_URL`,
`TEST_PORT`). -->

## Starting Development (services)

<!-- project: the exact sequence from a fresh clone to a running service, with host ports, e.g.

```sh
docker compose up -d postgres redis tereo                # host ports <pg> / <redis> / <tereo>
cp packages/<service>/.env.example packages/<service>/.env
npm run prisma:generate && npx nx run @<service>-io/sdk:build
cd packages/<service>
npm run db:migrate:deploy
npm run dev                                              # http://localhost:<port>
```

Then: the UI's dev server and port, how to run the whole stack in Docker (`docker compose up
--build`, the `migrate` image applying migrations before the app starts), which host ports are
overridable and by which env vars, and Tereo's first-boot setup. -->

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
| `docker compose logs -f <service>`          | Tail the service                                        |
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

<!-- project: this repo's known failure modes and their fixes. -->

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
