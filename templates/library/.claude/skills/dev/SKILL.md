---
name: dev
description: exampleo dev command reference. Use when installing, building, testing, checking formatting, import order, lint, types, dependency licenses or package contents, or writing a version plan.
---

# exampleo Dev Commands

A library repository: one published package, `@exampleo-io/core`, in `packages/core`. No services,
no database, no Docker.

## Setup

```sh
fnm use            # or nvm use; reads .nvmrc (Node 26)
npm ci
```

## Commands (run from the repo root)

| What                           | Command                                                 |
| ------------------------------ | ------------------------------------------------------- |
| Format / check formatting      | `npm run format` / `npm run format:check`               |
| Sort imports / check order     | `npm run sort-imports` / `npm run sort-imports:check`   |
| Lint                           | `npm run lint`                                          |
| Type check                     | `npm run check`                                         |
| Dependency licenses            | `npm run license:check`                                 |
| Build                          | `npm run build`                                         |
| Unit tests                     | `npm run test:unit` (one file: `npx vitest run <path>`) |
| Type tests (`*.test-d.ts`)     | `npm run test:types`                                    |
| Package contents (after build) | `npm run pack:check`                                    |
| README examples (after build)  | `npm run readme:check`                                  |
| Version plan                   | `npm run version-plan`                                  |

## Before a PR

CI runs these in order and fails on any of them:

```sh
npm run format:check && npm run sort-imports:check && npm run lint && npm run check \
  && npm run license:check && npm run build && npm run test:unit && npm run test:types \
  && npm run pack:check && npm run readme:check
```

A change to `packages/core/src` (outside `src/tests/`) needs a version plan: `npm run version-plan`,
then commit the file in `.nx/version-plans/`. A breaking change is `major`, also before 1.0.

## Troubleshooting

| Symptom                                      | Fix                                                                                                          |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `pack:check` says `dist/index.js` is missing | Run `npm run build` first                                                                                    |
| `license:check` fails on a new dependency    | Pick another dependency, or get a maintainer's approval and add it to `license-exceptions.json` and `NOTICE` |
| Engine warning on install                    | Use the Node version in `.nvmrc`                                                                             |
