---
name: test
description: Testing patterns for Exampleo — the Vitest suite (unit and int projects) where int runs one real server against a dedicated test database with real users and tokens. Use when writing tests, deciding where a test goes, running the suite, or debugging test failures.
paths:
  - packages/exampleo/src/tests/**
  - packages/exampleo/vitest.config.ts
---

# Testing Patterns

The rules live in `packages/exampleo/src/tests/README.md`: layout, filenames, the size cap, projects,
tags, and a "where does my test go" list with worked cases.
`src/tests/conventions/testLayout.unit.test.ts` enforces them and names the offending paths. Read the
README first; this skill covers the parts it does not.

## Two projects

| Project | Files            | Needs                                                                                |
| ------- | ---------------- | ------------------------------------------------------------------------------------ |
| `unit`  | `*.unit.test.ts` | Nothing: no server, database, Redis or network                                       |
| `int`   | `*.test.ts`      | Postgres and Redis, and **one real server** that every `int` file talks to over HTTP |

`int` files run serially (shared server and database) in no promised order.

## Where does my test go?

`src/tests` mirrors `src/`:

| Changing                            | Test                                                                                                      |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------- |
| a route                             | `routes/<URL path>/<folder>.test.ts`, named for the router folder (`routes/v1/projects/projects.test.ts`) |
| the root router (`routes/index.ts`) | `routes/routes.test.ts`, `routes/routes.<aspect>.test.ts`                                                 |
| an entry point                      | `index.test.ts`, `app.test.ts`, `worker.test.ts`                                                          |
| a Zod schema                        | `<base>.validation.unit.test.ts`, one `it.each` table                                                     |
| a util or module                    | `utils/<name>.unit.test.ts` (pure) or `.test.ts` (database, Redis)                                        |
| a job                               | `jobs/<job>.test.ts`                                                                                      |
| a sequence across routes            | `flows/<area>/<flow>.test.ts`                                                                             |
| the repo's own conventions          | `conventions/<name>.unit.test.ts`                                                                         |

Filename form: `<base>[.<aspect>][.<method>][.unit].test.ts`. Aspects are `validation`, `permissions`,
`races`, `audit`, `limits`, `errors`; a file without one holds the main behaviour. Split by aspect
only when the main file nears the cap. A test that exercises one route belongs to that route even if
it sets up state through others.

Tags go at the top, one `// @module-tag` per line, in this order: the tier (`unit` or `int`), the
primary area, then any other area or detail tags. The primary area comes from the path
(`src/tests/setup/tags.ts`, longest prefix wins).

Areas: `projects`, `realtime` (`websocket/`, `jobs/realtimeRelay`) and `platform` (health, status,
conventions, app wiring).

## Running tests

```sh
npm run test:int                                     # repo root: the test stack up, the suite, down
npm run test:stack:up                                # or keep the stack up and, in packages/exampleo:
npm run test:unit                                    # unit project
npm run test:int                                     # int project, against the running stack
npm run test:local -- --tags-filter "<expr>"         # any tag expression, both projects
npx vitest --list-tags
npx vitest run --project int <path>                  # one file
```

During work, run the focused tests (the file, or a tag expression) — CI runs the full suite.

## Setup

- `int` reads the service's `.env` and points it at **`<db>_test`** and **Redis db 1** — never the dev
  ones. `TEST_DATABASE_URL`, `TEST_REDIS_URL` and `TEST_PORT` override them, so two worktrees can run
  side by side. `NODE_ENV=test`, `LOG_LEVEL=silent`.
- `globalSetup` migrates (and seeds, if the service seeds) the test database, then starts the one
  server. Stop the dev server first if it holds the port.
- The server's own worker runs mid-test. A test that needs a queue quiet pauses it and resumes it in
  `afterAll`.

The stack is `docker-compose.test.yml`: Postgres (`exampleo_test`, 5472), Redis (6419, db 1) and the
released Tereo image (4031), provisioned with `tereo-provisioning.json` and the test document
`src/tests/fixtures/tereo-test-provisioning.json`. `globalSetup` migrates, waits for Tereo to answer
and to issue a test client a token, installs the outbox log trigger, and starts the server on 4041
(`ROLE=all`, so the worker's jobs run during the tests).

## Auth in Tests

**There is no test-mode auth.** Every token is a real token for a real user or service account,
verified by the same middleware as production; permissions come from roles that user really holds.
Never hand-craft a token, stub the auth middleware, or add a test-only bypass to the service.

- Tokens come from one helper (`src/tests/support/principals.ts`), which creates the user, the
  organization and a role holding exactly the permissions the test asks for.
- A user's permissions are the **union of their roles** — use a fresh user for a narrower set.
- Permissions, roles and event types a test needs that the service doesn't declare are created under
  a dedicated test owner, never under the service's own declaration.

`getClientToken(name)` (`support/principals.ts`) returns a real Tereo token for one of the test
clients in `support/pure/testClients.ts`: `reader`, `writer`, `archiver` and `none`, each an
integration bound to Tereo's default organization that signs in with `client_credentials` and
holds one role. `freshClientToken` gets an uncached one, `revokeToken` revokes it at Tereo.
There are no other organizations in the test stack, so cross-organization isolation is covered by
the queries' organization filter and `getProjectCached`'s check, not by a second tenant.

### Route auth is generated

`routes/routes.permissions.test.ts` walks every mounted route and asserts 401 without a token and 403
for a token with no permissions. Routes that take no bearer token are listed with a reason in an
allowlist. It does **not** prove which permission a route needs or resource-scoped access
(organization, ownership, grants). So a new route needs no generic 401/403 test, but does need a
`.permissions` test for its own rules.

## Integration Test Pattern

```typescript
// @module-tag int
// @module-tag projects
import { getTestPrincipalToken } from "../../../support/principals.js";
import { BASE_URL } from "../../../support/http.js";
import { describe, expect, it } from "vitest";

describe("POST /v1/projects", () => {
  it("returns 403 without exampleo.projects.write", async () => {
    const token = await getTestPrincipalToken({
      organizationId: "other-org-1",
      permissions: ["exampleo.projects.read"],
    });

    const response = await fetch(`${BASE_URL}/v1/projects`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ name: "x", slug: "x" }),
    });

    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ error: "forbidden" });
  });
});
```

Errors come back as `{ error, error_description }`.

## Asserting Side Effects

Tests may read the test database through `prisma` to check what the API can't show. Write one test
per mutation for its side effects (in `.audit` when the main file is near the cap):

- **Audit and webhooks**: the outbox row (`destination = "audit"` / `"webhook"`, the event type, the
  actor's `userId`) filtered on the test's own organization — or drain it with the SDK's
  `processBatch()` and check what tereo received.
- **Atomicity**: a rolled-back mutation leaves no outbox row.
- **Background jobs**: call the job's exported function directly, then check the rows.

<!-- @ui-start -->

## UI tests

- Vitest + Testing Library (`@testing-library/react`, `@testing-library/user-event`) in jsdom; test
  files sit next to what they test (`<name>.test.tsx`), setup and render helpers in `src/testing/`.
- Query by role and accessible name, act with `userEvent`, wait with `findBy…`/`waitFor`, then assert.
- Mock the network at the axios boundary, never the library components.
- Name a test for the behaviour a user sees; several inputs with the same act and assertion are one
  `it.each` table.

<!-- @ui-end -->

## DO

- Put each test where the README says; one tier tag first, then the primary area tag, **one
  `// @module-tag` per line**
- Keep every file at 800 lines or fewer; split by aspect, then method
- Put validation in `.validation.unit` tables against the route's exported Zod schema, with one 400
  case in the route's `int` file proving the schema is wired in
- Test through HTTP against the running server for anything a route does
- Test route-specific authorization (`.permissions`), 404 for unknown **and unreadable** ids, and
  cross-organization isolation
- Put multi-route sequences in `flows/<area>/`, and a one-route test with the route
- Assert the outbox rows for new mutations
- Track what you create and remove it in `afterAll`
- Use unique names and fresh UUIDs — the database persists across runs
- Use descriptive names: `it("returns 404 for a project in another organization")`

## DON'T

- Don't mock the database, Redis or auth — `int` hits real Postgres, Redis and the real middleware
- Don't import `utils/db/`, `app.ts`, `index.ts`, `worker.ts` or `support/` (except pure helpers) in a
  `.unit` file
- Don't name a file after a bug or ticket, or invent an aspect
- Don't assume a clean database: migrations apply forward, nothing is reset
- Don't point tests at the dev database or run them while the dev server holds the port
- Don't rely on another file's state, or on the server's worker being idle
- Don't forget `.js` on relative imports; sort imports like source files
