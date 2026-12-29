---
name: service-test
description: "Back end: Section 5. Service tests for <service> — the int project against one real server, Postgres, Redis and the released Tereo image, where each test goes, tags and the 800-line cap, real test-client tokens with no test-mode auth, and side-effect, socket and job tests. Use when writing or debugging a service's tests."
paths:
  - packages/<service>/src/tests/**
  - packages/<service>/vitest.config.ts
---

<!--
TEMPLATE. Copy to `.claude/skills/service-test/SKILL.md` in a service repository, fill every
"project:" comment block and every `<placeholder>`, and keep the rest of the wording identical.
Delete this comment once filled in.

The rules every package follows (Vitest, the `unit` project, naming, how tests are written) are in
the `test` skill. Worked filling: `templates/service/.claude/skills/service-test/SKILL.md`, with the
rules it points to in `templates/service/packages/exampleo/src/tests/README.md`.
-->

# Service Tests

A service follows the `test` skill (standards 4.8) and adds an `int` project: one real server against
real Postgres, Redis and the released Tereo image (standards 5.11).

<!-- project: where the full rules live (`packages/<service>/src/tests/README.md`, with a "where
does my test go" list, enforced by `src/tests/conventions/testLayout.unit.test.ts`). -->

## Projects

| Project | Files             | Needs                                                                              |
| ------- | ----------------- | ---------------------------------------------------------------------------------- |
| `unit`  | `*.unit.test.ts`  | Nothing: no server, database, Redis, Tereo or network                              |
| `int`   | other `*.test.ts` | Postgres, Redis, the released Tereo image and **one real server** every file calls |

`int` files run serially (one server and database) in no promised order.

## Where Does My Test Go?

Filename form: `<base>[.<aspect>][.<method>][.unit].test.ts`, `<base>` named for the source file or
router folder.

| Changing                            | Test                                                                                |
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

## Tags and the Size Cap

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
npm run test:int                                     # repo root: test stack up, suite, down
npm run test:stack:up                                # or keep the stack up, and in packages/<service>:
npm run test:int                                     #   the int project against it
npx vitest run --project int <path>                  # one file (packages/<service>, stack up)
npm run test:local -- --tags-filter "<expr>"         # any tag expression, both projects
```
-->

During work, run the focused tests (the file, or a tag expression); CI runs the full suite.

## Setup

- `int` runs against a test stack (`docker-compose.test.yml`): Postgres with a **test database**,
  Redis (db 1) and the **released Tereo image**, provisioned with the service's document and a
  test-only one. Never the dev database. `TEST_DATABASE_URL`, `TEST_REDIS_URL`, `TEST_TEREO_URL`
  and `TEST_PORT` move it, so two worktrees can run side by side.
- `globalSetup` migrates the test database, waits for Tereo, and starts the one server with
  `ROLE=all`, so the worker's jobs run during the tests. A test that needs a queue quiet says so.

<!-- project: ports, the fixtures globalSetup installs, anything else the test server does at start. -->

## Auth in Tests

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

## Integration Test Pattern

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

## Side Effects and Sockets

- **Audit and webhooks**: the reaper deletes outbox rows once Tereo has them, so tests read a copy
  that `globalSetup` logs with a trigger (`outboxRowsFor(entityId)` in `support/outboxLog.ts`), and
  compare each row's transaction id with the change's to show it was written in the same
  transaction. One test per mutation (in `.audit` when the main file nears the cap).
- **Atomicity**: a rolled-back mutation leaves no outbox row and sends no socket message.
- **Sockets**: connect with `socket.io-client` and a real test-client token
  (`support/socket.ts`): refused without a valid token, a message after a change, nothing after a
  rolled-back change, a subscription refused without permission, access lost when it is revoked
  (`tests/websocket/index.test.ts`).
- **Jobs**: call the job's exported function directly, then check the rows.

## DO

- Put each test where the layout says, with its tags first
- Keep every file at 800 lines or fewer
- Put validation in `.validation.unit` tables against the route's exported Zod schema, with one 400
  case in the route's `int` file proving the schema is wired in
- Test through HTTP against the running server for anything a route does
- Test route-specific authorization (`.permissions`) and 404 for unknown **and unreadable** ids
- Assert the outbox rows for new mutations
- Use unique names and fresh UUIDs: the database persists across runs

## DON'T

- Don't mock the database, Redis, Tereo or auth: `int` hits the real ones
- Don't import `utils/db/`, `utils/redis.ts`, the entry points, `setup/` or non-pure `support/` in
  a `.unit` file
- Don't invent an aspect
- Don't assume a clean database, or rely on another file's state or an idle worker
- Don't point tests at the dev database or run them while the dev server holds the port

Related skills: `test`, `backend`, `outbox`, `dev`.
