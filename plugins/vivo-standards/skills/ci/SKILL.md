---
name: ci
description: "CI: Section 8. The checks CI runs on every PR and push to master, the extra ones for services, the other workflows, and how to run them locally before a PR. Use before creating or updating a PR, when a CI step fails, or when adding or changing a workflow."
---

# CI

The rules are standards section 8. CI runs from `.github/workflows/ci.yml` on every pull request
and every push to `master`. Each check is a **separate, named step**, so a failure says which check
failed; keep it that way when editing the workflow.

## Before Creating a PR

Run what CI runs, in its order:

```sh
npm run format:check && npm run sort-imports:check && npm run lint && npm run check \
  && npm run license:check && npm run build && npm run test:unit && npm run test:types \
  && npm run pack:check && npm run readme:check
```

The repository's own steps, in order, are in `.github/workflows/ci.yml`. A service adds
`prisma:generate` first, then `test:int`, `openapi:check`, `helm:lint`, `docker:smoke`, and `test:e2e`
with a UI.

Check the PR's size too (`git diff --shortstat master...HEAD`, without generated files): over 5,000
lines fails `labels.yml` once any package is at 1.0.0 (`repository` skill).

`npm run format` and `npm run sort-imports` fix what their checks report. While working, run the
focused tests for what you changed; CI runs the full suite.

## Required Steps, Every Repository (8.1)

| #   | Step              | Command                           | Fails when                                                                                                |
| --- | ----------------- | --------------------------------- | --------------------------------------------------------------------------------------------------------- |
| 1   | Install           | `npm ci`                          | The lockfile doesn't match `package.json`                                                                 |
| 2   | Format            | `npm run format:check`            | A file isn't Prettier-formatted                                                                           |
| 3   | Import order      | `npm run sort-imports:check`      | Imports aren't sorted (`code-style` skill)                                                                |
| 4   | Lint              | `npm run lint`                    | ESLint reports an error                                                                                   |
| 5   | Type check        | `npm run check`                   | `tsc --noEmit` fails in any package or in `scripts/`                                                      |
| 6   | License check     | `npm run license:check`           | A production dependency is off the allowlist (`licensing`)                                                |
| 7   | Build             | `npm run build`                   | Any package fails to build                                                                                |
| 8   | Unit, type tests  | `npm run test:unit`, `test:types` | A test fails; type tests only for published packages                                                      |
| 9   | Integration tests | `npm run test:int`                | (services) against real Postgres and Redis                                                                |
| 10  | Package contents  | `pack:check`, `readme:check`      | A published package's contents, exports, dependencies or README examples are wrong (`published-packages`) |

## Additional Steps for Services (8.2)

| #   | Step              | Fails when                                                                  |
| --- | ----------------- | --------------------------------------------------------------------------- |
| 11  | Prisma generate   | The client can't be generated (runs before the type check)                  |
| 12  | OpenAPI           | The spec doesn't lint, or the committed bundle is stale (`openapi` skill)   |
| 13  | Helm              | `helm lint` fails on `charts/<name>`                                        |
| 14  | Docker smoke test | The image doesn't build, or doesn't reach `/health/ready` with its database |

## Other Workflows (8.3)

| Workflow                 | Does                                                                        |
| ------------------------ | --------------------------------------------------------------------------- |
| `version-plan-check.yml` | Fails a PR that changes a released package without a plan (`releases`)      |
| `create-version-pr.yml`  | Opens the `chore(release): bump versions` PR                                |
| `publish.yml`            | Publishes on merge of that PR (`releases`)                                  |
| `labels.yml`             | Checks the branch name, PR title and size, and labels the PR (`repository`) |
| CodeQL                   | Code scanning (`security`)                                                  |

## When a Step Fails

1. Read which named step failed and run the same command locally.
2. Fix the cause. Don't skip, disable or weaken a check, add `continue-on-error`, or mark a test
   skipped to get a green run.
3. If a check itself is wrong, say so in the PR and fix the check here in the standards repository
   (shared scripts, 4.7) rather than in the copy.

## Type I

A Type I application (standards 12.4) publishes no packages and needs no end-to-end suite, so it has
no type-test, package-contents, README-example or end-to-end steps.

## DON'T

- Don't merge on a red run, or push to make CI pass without understanding the failure
- Don't fold several checks into one step

Related skills: `dev`, `releases`, `published-packages`.
