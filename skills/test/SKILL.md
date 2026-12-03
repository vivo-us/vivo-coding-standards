---
name: test
description: Testing patterns for <project> — the Vitest suite (unit, int and type-test projects), where each test goes, tags and the size cap, integration tests against a real server and the released Tereo image with real test-client tokens, side-effect and socket tests, published-package checks, UI and end-to-end tests. Use when writing tests, deciding where a test goes, running the suite, or debugging test failures.
paths:
  - packages/<package>/src/tests/**
  - packages/<package>/vitest.config.ts
  - vitest.config.ts
---

<!--
TEMPLATE. Copy to `.claude/skills/test/SKILL.md`, fill every "project:" comment block and every
`<placeholder>`, and delete what doesn't apply: a library deletes every section whose heading says
"(services)"; a repo without a UI deletes "UI and end-to-end tests"; a repo that publishes nothing
deletes "Published packages". Keep the rest of the wording identical. Delete this comment once
filled in.

Two worked fillings, in the VIVO coding standards repository:
- a library: `templates/library/.claude/skills/test/SKILL.md`
- a service: `templates/service/.claude/skills/test/SKILL.md`, with the rules it points to in
  `templates/service/packages/exampleo/src/tests/README.md`
-->

# Testing Patterns

Tests use **Vitest**. `src/tests/` mirrors `src/` in each package, so a source path tells you which
test covers it and a test's path tells you what it covers (standards 5.11, 4.6).

<!-- project: where the full rules live (a service: `packages/<service>/src/tests/README.md`, with
a "where does my test go" list, enforced by `src/tests/conventions/testLayout.unit.test.ts`), and
the packages that have tests. -->

## Projects

| Project | Files             | Needs                                                                                         |
| ------- | ----------------- | --------------------------------------------------------------------------------------------- |
| `unit`  | `*.unit.test.ts`  | Nothing: no server, database, Redis, Tereo or network                                         |
| `int`   | other `*.test.ts` | (services) Postgres, Redis, the released Tereo image and **one real server** every file calls |
| `types` | `*.test-d.ts`     | (published packages) Vitest's typecheck; nothing runs                                         |

`int` files run serially (one server and database) in no promised order.

## Where Does My Test Go?

Filename form: `<base>[.<aspect>][.<method>][.unit].test.ts`, `<base>` named for the source file or
router folder. A library's tests are all `.unit`: `src/parseDuration.ts` →
`src/tests/parseDuration.unit.test.ts`.

| Changing (services)                 | Test                                                                                |
| ----------------------------------- | ----------------------------------------------------------------------------------- |
| a route                             | `routes/<URL path>/<folder>.test.ts` (`routes/v1/projects/project/project.test.ts`) |
| the root router (`routes/index.ts`) | `routes/routes.<aspect>.test.ts`                                                    |
| an entry point                      | `index.test.ts`, `app.test.ts`, `worker.test.ts`                                    |
| a Zod schema                        | `<base>.validation.unit.test.ts`, one `it.each` table                               |
| a util or module                    | `utils/<name>.unit.test.ts` (pure) or `.test.ts` (database, Redis)                  |
| a job                               | `jobs/<job>.test.ts`                                                                |
| the socket server                   | `websocket/index.test.ts`                                                           |
| a sequence across routes            | `flows/<area>/<flow>.test.ts`                                                       |
| the repo's own conventions          | `conventions/<name>.unit.test.ts`                                                   |

Aspects are `validation`, `permissions`, `races`, `audit`, `limits`, `errors`; a file without one
holds the main behaviour. Split by aspect only when the main file nears the cap. A test that
exercises one route belongs to that route even if it sets up state through others. `setup/`,
`support/` (`support/pure/` for helpers a `.unit` file may import) and `fixtures/` are not tests.

## Tags and the Size Cap (services)

- Every file starts with `// @module-tag` lines, one per line: the tier (`unit` or `int`, matching
  the filename), the primary area (the one its path maps to in `setup/tags.ts`), then any other
  area or detail tags (`race`, `job`, `security`, `slow`). `npx vitest --list-tags` lists them.
- **800 lines at most** per `.ts` file under `src/tests`. Split by aspect, then by method; a file
  that still can't fit is listed in `conventions/oversize.ts` with its path, a ceiling and a reason.
- `conventions/testLayout.unit.test.ts` enforces names, tags, the cap and what a `.unit` file may
  import.

<!-- project: this repo's areas and any path that maps to an unexpected area. -->

## Running Tests

<!-- project: the exact commands, e.g.

```sh
npm run test:unit                                    # unit project; nothing needed
npm run test:types                                   # type tests of the published packages
npx vitest run <path>                                # one file
npm run test:int                                     # (services) repo root: test stack up, suite, down
npm run test:stack:up                                # (services) or keep the stack up, and in packages/<service>:
npm run test:int                                     #   the int project against it
npm run test:local -- --tags-filter "<expr>"         # (services) any tag expression, both projects
```
-->

During work, run the focused tests (the file, or a tag expression); CI runs the full suite.

## Setup (services)

- `int` runs against a test stack (`docker-compose.test.yml`): Postgres with a **test database**,
  Redis (db 1) and the **released Tereo image**, provisioned with the service's document and a
  test-only one. Never the dev database. `TEST_DATABASE_URL`, `TEST_REDIS_URL`, `TEST_TEREO_URL`
  and `TEST_PORT` move it, so two worktrees can run side by side.
- `globalSetup` migrates the test database, waits for Tereo, and starts the one server with
  `ROLE=all`, so the worker's jobs run during the tests. A test that needs a queue quiet says so.

<!-- project: ports, the fixtures globalSetup installs, anything else the test server does at start. -->

## Auth in Tests (services)

**There is no test-mode auth.** Every token is a real Tereo token, verified by the same middleware
as production; permissions come from roles that caller really holds. Never hand-craft a token, stub
the auth middleware, mock Tereo, or add a test-only bypass to the service.

- Tereo issues user tokens only through browser sign-in, so tests use **test clients**: a test-only
  provisioning document declares one client per access level (`reader`, `writer`, `archiver`,
  `none`, …), each holding one role, and tests get their tokens with the `client_credentials` grant.
  Each acts as its own service-account user.
- The clients are declared once, in code (`support/pure/testClients.ts`), and the test document is
  generated from them. A new permission level gets a new client.
- `routes/routes.permissions.test.ts` walks every operation in the OpenAPI spec and checks 401
  without a token, 403 for `none`, and that a client holding exactly the operation's permission
  (its security scope) gets through. A new route needs no generic 401/403 test, but does need a
  `.permissions` test for its own rules (organization scope, ownership).

<!-- project: the helper (`getClientToken(name)` in `support/principals.ts`), the clients and their
permissions, the test organization, and what isn't covered (e.g. no second organization). -->

## Integration Test Pattern (services)

```typescript
// @module-tag int
// @module-tag projects
import { api } from "../../../support/http.js";
import { describe, expect, it } from "vitest";

describe("POST /v1/projects", () => {
  it("returns 403 without <service>.projects.write", async () => {
    const res = await api("POST", "/v1/projects", {
      as: "reader",
      body: { name: "x" },
    });

    expect(res.status).toBe(403);
    expect(res.body).toMatchObject({ error: "forbidden" });
  });
});
```

Errors come back as `{ error, error_description, issues?, request_id }`. The template's
`tests/routes/v1/projects/projects.test.ts` is the full example.

## Side Effects and Sockets (services)

- **Audit and webhooks**: the reaper deletes outbox rows once Tereo has them, so tests read a copy
  that `globalSetup` logs with a trigger (`outboxRowsFor(entityId)` in `support/outboxLog.ts`), and
  compare each row's transaction id with the change's to show it was written in the same
  transaction. One test per mutation (in `.audit` when the main file nears the cap).
- **Atomicity**: a rolled-back mutation leaves no outbox row and sends no socket message.
- **Sockets**: connect with `socket.io-client` and a real test-client token
  (`support/socket.ts`): refused without a valid token, a message after a change, nothing after a
  rolled-back change, a subscription refused without permission (when the service has
  `subscribe`), access lost when it is revoked
  (`tests/websocket/index.test.ts`).
- **Jobs**: call the job's exported function directly, then check the rows.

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

## UI and End-to-End Tests

<!-- project: delete this section if the repo has no UI. -->

- Vitest + Testing Library (`@testing-library/react`, `@testing-library/user-event`) in jsdom;
  test files sit next to what they test (`<Name>.test.tsx`), setup and render helpers in
  `src/testing/`. Query by role and accessible name, act with `userEvent`, wait with
  `findBy…`/`waitFor`. Mock the network at the axios boundary, never the library components.
- **End-to-end**: `packages/<service>-e2e`, Playwright driving the real UI against the real stack
  (the service, Postgres, Redis and the released Tereo image): sign-in and each feature's main flow
  (standards 6.6).

## DO

- Put each test where the layout says, with its tags first (services)
- Keep every file at 800 lines or fewer (services)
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
