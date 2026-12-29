---
name: ui-test
description: "Front end: Section 6. UI tests — component tests with Vitest and Testing Library next to what they test, and the Playwright end-to-end suite against the real stack. Use when writing or debugging a UI component test or an end-to-end test."
paths:
  - packages/*-ui/src/**/*.test.tsx
  - packages/*-ui/src/testing/**
  - packages/*-e2e/**
---

# UI Tests

A UI follows the `test` skill (standards 4.8) and adds component tests (6.7) and, in a service, an
end-to-end suite (6.6).

Test helpers are in the UI package's `src/testing/`; the e2e package's `playwright.config.ts` sets up
the suite.

## Component Tests (6.7)

- **Vitest + Testing Library** (`@testing-library/react`, `@testing-library/user-event`) in jsdom.
- Test files sit **next to what they test**: `ProjectList.tsx` → `ProjectList.test.tsx`. Setup
  and render helpers live in `src/testing/`.
- Find elements by **role and accessible name** (`getByRole("button", { name: "Save" })`), not by
  class or test id; act with `userEvent`; wait with `findBy…` or `waitFor`.
- Replace only the **edge of the network** (standards 6.7): `src/testing/setup.ts` swaps
  `@tereo-io/react` and `socket.io-client` for the stand-ins in `src/testing/tereo.ts` and
  `src/testing/socket.ts`. Never mock `@kosmeo-ui/react` components.
- In a test, `signInAs(permissions)` signs in a user with those permissions, `answer(handler)`
  sets what the API answers, `requests` records what was called, and `sockets` holds the open
  sockets, to push a message into. `renderPage(element)` renders a screen the way the app does.
- Every test file starts with its `// @module-tag` lines (`unit`, then its area), from the tags in
  the UI's `vitest.config.ts`; `strictTags` fails a file without them.

```tsx
import { screen } from "@testing-library/react";
import { renderPage } from "@/testing/render";
import { expect, it } from "vitest";
import { ProjectsList } from "./ProjectsList";

it("lists the projects, each a link to its page", async () => {
  renderPage(<ProjectsList />);

  const link = await screen.findByRole("link", { name: "Apollo" });
  expect(link).toHaveAttribute("href", "/projects/1");
});
```

## End-to-End Tests (6.6)

- A service with a UI has an end-to-end suite in its own package, `packages/<service>-e2e`.
- **Playwright** drives the real UI in a browser against the real stack: the service, its database
  and Redis, and the released Tereo image. Nothing is mocked.
- It covers **sign-in and the main flow of each feature**. A new feature gets a spec for its main
  flow.
- CI runs it on every PR that touches the service or its UI.

`npm run e2e:browsers` once, then `npm run test:e2e` (it starts the whole stack).

## Type I

A Type I application (standards 12.4) doesn't need the end-to-end suite, and component tests are
recommended rather than required. Both are added when it is promoted (12.6).

## DO

- Query by role and accessible name, as a user would find the element
- Add a component test with every component change, and an end-to-end spec with every new feature

## DON'T

- Don't mock `@kosmeo-ui/react` components, or stub `@tereo-io/react` any other way than through
  `src/testing/`
- Don't test implementation details: state, hooks' internals, class names
- Don't mock anything in the end-to-end suite

Related skills: `ui`, `test`, `ci`.
