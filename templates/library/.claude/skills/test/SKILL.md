---
name: test
description: Testing patterns for exampleo — the Vitest unit suite for @exampleo-io/core. Use when writing, running or reorganizing tests.
paths:
  - packages/*/src/tests/**
  - vitest.config.ts
---

# Testing

## Layout

- Tests live in `packages/<package>/src/tests/`, mirroring `src/`: `src/parseDuration.ts` is tested
  by `src/tests/parseDuration.unit.test.ts`.
- File names are `<base>[.<aspect>].unit.test.ts`. An aspect splits a large suite by concern
  (`parseDuration.errors.unit.test.ts`).
- A library has only the `unit` project: no server, no network, no shared state between files.
- `src/tests/` is excluded from the build and from the published package (`pack:check` fails if a
  test file would ship).

## Running

```sh
npm run test:unit                          # everything
npx vitest run packages/core/src/tests/parseDuration.unit.test.ts
npx vitest                                 # watch mode
```

## Writing tests

- Test through the public API (`src/index.ts` exports), not private helpers, unless a helper has
  rules of its own worth pinning down.
- Table-driven cases with `it.each` for parsers and formatters; one case per behaviour.
- Assert the error class and its fields (`DurationError`, `input`), not only that something threw.
- Round-trip properties (`parse(format(x)) === x`) catch drift between paired functions.
- No snapshots for values a reader can't check by eye.
