---
name: test
description: Testing patterns for exampleo — the Vitest suite (unit and type-test projects), where each test goes, and published-package checks. Use when writing tests, deciding where a test goes, running the suite, or debugging test failures.
paths:
  - packages/core/src/tests/**
  - vitest.config.ts
---

# Testing Patterns

Tests use **Vitest**. `src/tests/` mirrors `src/` in each package, so a source path tells you which
test covers it and a test's path tells you what it covers (standards 5.11, 4.6).

`@exampleo-io/core` (`packages/core`) is the one package; its tests are in
`packages/core/src/tests/`, all `unit` and `types`.

## Projects

| Project | Files            | Needs                                                 |
| ------- | ---------------- | ----------------------------------------------------- |
| `unit`  | `*.unit.test.ts` | Nothing: no server, database, Redis, Tereo or network |
| `types` | `*.test-d.ts`    | (published packages) Vitest's typecheck; nothing runs |

## Where Does My Test Go?

Filename form: `<base>[.<aspect>][.<method>][.unit].test.ts`, `<base>` named for the source file or
router folder. A library's tests are all `.unit`: `src/parseDuration.ts` →
`src/tests/parseDuration.unit.test.ts`.

Aspects are `validation`, `permissions`, `races`, `audit`, `limits`, `errors`; a file without one
holds the main behaviour. Split by aspect only when the main file nears the cap. A test that
exercises one route belongs to that route even if it sets up state through others. `setup/`,
`support/` (`support/pure/` for helpers a `.unit` file may import) and `fixtures/` are not tests.

## Running Tests

```sh
npm run test:unit                                                    # unit project; nothing needed
npm run test:types                                                   # type tests
npx vitest run packages/core/src/tests/parseDuration.unit.test.ts    # one file
```

During work, run the focused tests (the file, or a tag expression); CI runs the full suite.

## Published Packages

For each package published to npm (standards 4.6):

- **Type tests** (`src/tests/*.test-d.ts`, the `types` project) pin the public types with
  `expectTypeOf`, so a change that widens one to `any` fails.
- **README examples** are code: `npm run readme:check` type-checks every ` ```ts ` block against
  the built package and runs it.
- **Package contents**: `npm run pack:check` checks what `npm pack` would ship (no tests), the
  `exports` map, and that declared dependencies match what the build imports.

## Writing Tests

- Test through the public API (a library's `src/index.ts`, a service's HTTP routes), not private
  helpers, unless a helper has rules of its own worth pinning down.
- Table-driven cases with `it.each`; one case per behaviour.
- Assert the error class and its fields (or the error code), not only that something threw.
- No snapshots for values a reader can't check by eye.
- Name a test for the behaviour: `it("returns 404 for a project in another organization")`.

## DO

- Put validation in `.validation.unit` tables against the route's exported Zod schema, with one 400
  case in the route's `int` file proving the schema is wired in
- Test through HTTP against the running server for anything a route does
- Test route-specific authorization (`.permissions`) and 404 for unknown **and unreadable** ids
- Assert the outbox rows for new mutations
- Use unique names and fresh UUIDs: the database persists across runs
- Add type tests and README examples with every new public API of a published package

## DON'T

- Don't mock the database, Redis, Tereo or auth: `int` hits the real ones
- Don't import `utils/db/`, `utils/redis.ts`, the entry points, `setup/` or non-pure `support/` in
  a `.unit` file
- Don't name a file after a bug or ticket, or invent an aspect
- Don't assume a clean database, or rely on another file's state or an idle worker
- Don't point tests at the dev database or run them while the dev server holds the port
- Don't forget `.js` on relative imports in Node packages; sort imports like source files
