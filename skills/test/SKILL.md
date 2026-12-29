---
name: test
description: "Tooling: Section 4. Testing for <project> — Vitest, where each test goes and how it is named, the unit project, running tests and how tests are written. Use when writing tests, deciding where a test goes, running the suite, or debugging test failures."
paths:
  - packages/<package>/src/tests/**
  - packages/<package>/vitest.config.ts
  - vitest.config.ts
---

<!--
TEMPLATE. Copy to `.claude/skills/test/SKILL.md`, fill every "project:" comment block and every
`<placeholder>`, and keep the rest of the wording identical. Delete this comment once filled in.

What a repository adds lives in other skills: a service's `int` tests in `service-test` (5.11),
type tests and README examples in `published-packages` (4.6), UI tests in `ui-test` (6.6, 6.7).

Two worked fillings, in the VIVO coding standards repository:
- a library: `templates/library/.claude/skills/test/SKILL.md`
- a service: `templates/service/.claude/skills/test/SKILL.md`
-->

# Testing

Tests use **Vitest** (standards 4.8). `src/tests/` mirrors `src/` in each Node package, so a source
path tells you which test covers it and a test's path tells you what it covers.

<!-- project: the packages that have tests, which kinds each has, and the skill for each kind
beyond `unit` (`service-test`, `published-packages`, `ui-test`). -->

## Projects

| Project | Files                     | Needs                                                 | Rules                |
| ------- | ------------------------- | ----------------------------------------------------- | -------------------- |
| `unit`  | `*.unit.test.ts`          | Nothing: no server, database, Redis, Tereo or network | This skill           |
| `int`   | other `*.test.ts`         | (services) a real server, Postgres, Redis and Tereo   | `service-test`       |
| `types` | `*.test-d.ts`             | (published packages) Vitest's typecheck; nothing runs | `published-packages` |
| —       | `*.test.tsx` next to code | (UIs) jsdom                                           | `ui-test`            |

## Where Does My Test Go?

Filename form: `<base>[.<aspect>][.unit].test.ts`, with `<base>` named for the source file the test
covers and `.unit` on every test the `unit` project runs: `src/parseDuration.ts` →
`src/tests/parseDuration.unit.test.ts`.

- One test file per source file. An aspect (`validation`, `errors`, …) splits part of the
  behaviour into its own file only when the main file grows too large; a file without one holds
  the main behaviour.
- `setup/`, `support/` and `fixtures/` under `src/tests/` hold helpers, not tests.
- Never name a file after a bug or a ticket; name it for what it covers.

## Running Tests

<!-- project: the exact commands, e.g.

```sh
npm run test:unit                     # unit project; nothing needed
npx vitest run <path>                 # one file
```
-->

During work, run the focused tests (the file you changed); CI runs the full suite.

## Writing Tests

- Test through the public API (a library's `src/index.ts`, a service's HTTP routes), not private
  helpers, unless a helper has rules of its own worth pinning down.
- Table-driven cases with `it.each`; one case per behaviour.
- Assert the error class and its fields (or the error code), not only that something threw.
- No snapshots for values a reader can't check by eye.
- Name a test for the behaviour: `it("returns 404 for a project in another organization")`.

```typescript
import { parseDuration } from "../index.js";
import { describe, expect, it } from "vitest";

describe("parseDuration", () => {
  it.each([
    ["1h30m", 5_400_000],
    ["45s", 45_000],
  ])("parses %s", (input, ms) => {
    expect(parseDuration(input)).toBe(ms);
  });
});
```

## DO

- Put each test where `src/tests/` mirrors its source file
- Add a test with every behaviour change
- Use `.js` on relative imports in Node packages, and sort imports like source files

## DON'T

- Don't test private helpers that have no rules of their own
- Don't use snapshots for values a reader can't check
- Don't put anything that needs a network, database or server in a `.unit` file

Related skills: `service-test`, `published-packages`, `ui-test`, `dev`.
