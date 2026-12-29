---
name: dev
description: "Tooling: Section 4. Dev command reference for this repository. Use when installing, building, starting the project locally, managing the Docker stack, running tests, or running Prisma (generate, migrations). The pre-PR checks are in the `ci` skill."
---

# Dev Commands

What the repository holds, its ports and any project CLI are in its `CLAUDE.md` (_Project
overview_).

Everything is a root npm script, an Nx target from a package's `project.json` or `package.json`,
Docker Compose, or Prisma run inside the service package. Commands say which directory they run
from; "root" is the repository root.

## Setup

```sh
fnm use            # or nvm use; reads .nvmrc (Node 26.15.1 for development)
npm ci
```

`engines.node` is pinned to the LTS major for a service (`^26.15.1`) and a minimum for a library
(`>=22`); a library's code uses no API newer than that minimum.

## Root Scripts

Every repository has these (standards 4.2, 4.6, 7.1); `test:types`, `pack:check` and
`readme:check` matter where a package is published, and a repository that releases also has
`version-plan:check`:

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

The repository's other scripts are in its root `package.json`. A service adds `test:int`,
`test:stack:up` / `test:stack:down`, `prisma:generate`, `openapi:check`, `helm:lint`, `docker:smoke`,
and `test:e2e` with a UI.

The scripts in `scripts/` are TypeScript run directly by Node (`node scripts/<name>.ts`): no
`tsx`, no build. The shared ones (`sort-imports.ts`, `check-licenses.ts`, `check-pack.ts`,
`check-readme-examples.ts`, `release-versions.ts`) are identical copies of the standards
repository's `shared/scripts/`; a change goes there first (standards 4.7). Sort specific files with
`node scripts/sort-imports.ts <path>...`.

## Nx Targets

Run with `npx nx run <project>:<target>`, or across projects with `npx nx run-many -t <target>`.

Each project's targets are in its `project.json` or `package.json` (`npx nx show project
<project>`).

## Before Creating a PR

Run the checks CI runs, in its order: the `ci` skill lists them. A change to a released package
needs a version plan (the `releases` skill), and the PR description comes from the
`pr-description` skill.

## Running Tests

- Unit tests need no `.env`, database, Redis or server.
- While working, run the focused tests (one file, or a tag expression); the full suite runs in CI,
  or once at the end.
- Details: the `test` skill.

The exact commands are in `CLAUDE.md`'s _Local development_. A service's integration tests run
against a test stack (`docker-compose.test.yml`) with its own test database, never the dev
database. By default it takes the same host ports as the dev stack, so stop one before starting
the other, or move it with the `TEST_*` variables (the `service-test` skill).

## Starting Development (services)

The sequence from a fresh clone to a running service, with its host ports, is in `CLAUDE.md`'s
_Local development_.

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

- Run the CI checks before pushing (`ci` skill)
- Add a version plan for every changed released package (`releases` skill)
- (services) Run Prisma and vitest from the service package; generate migrations with
  `--create-only` and review the SQL before applying

## DON'T

- Don't publish by hand: releases go through the version-bump PR and `publish.yml`
- Don't edit a shared script in `scripts/` here; change it in the standards repository
- (services) Don't point tests at the dev database
- (services) Don't run `prisma migrate reset`, `db push --force-reset` or `docker compose down -v`
  without the user's say-so
