---
name: ui-test
description: "Front end: Section 6. UI tests — component tests with Vitest and Testing Library next to what they test, and the Playwright end-to-end suite against the real stack. Use when writing or debugging a UI component test or an end-to-end test."
paths:
  - packages/exampleo-ui/src/**/*.test.tsx
  - packages/exampleo-ui/src/testing/**
  - packages/exampleo-e2e/**
---

# UI Tests

A UI follows the `test` skill (standards 4.8) and adds component tests (6.7) and, in a service, an
end-to-end suite (6.6).

Helpers are in `packages/exampleo-ui/src/testing/` (`render.tsx`, `fixtures.ts`, `tereo.ts`,
`socket.ts`); `features/projects/components/ProjectsList.test.tsx` is a full component test. End to
end: `packages/exampleo-e2e/playwright.config.ts` and `src/tests/projects.spec.ts`.

## Component Tests (6.7)

- **Vitest + Testing Library** (`@testing-library/react`, `@testing-library/user-event`) in jsdom.
- Test files sit **next to what they test**: `ProjectList.tsx` → `ProjectList.test.tsx`. Setup
  and render helpers live in `src/testing/`.
- Find elements by **role and accessible name** (`getByRole("button", { name: "Save" })`), not by
  class or test id; act with `userEvent`; wait with `findBy…` or `waitFor`.
- Mock the network at the **axios boundary**. Never mock the `@kosmeo-ui/react` or
  `@tereo-io/react` components.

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

- A service with a UI has an end-to-end suite in its own package, `packages/exampleo-e2e`.
- **Playwright** drives the real UI in a browser against the real stack: the service, its database
  and Redis, and the released Tereo image. Nothing is mocked.
- It covers **sign-in and the main flow of each feature**. A new feature gets a spec for its main
  flow.
- CI runs it on every PR that touches the service or its UI.

`npm run e2e:browsers` once, then `npm run test:e2e` (starts the whole stack).

## Type I

A Type I application (standards 12.4) doesn't need the end-to-end suite, and component tests are
recommended rather than required. Both are added when it is promoted (12.6).

## DO

- Query by role and accessible name, as a user would find the element
- Add a component test with every component change, and an end-to-end spec with every new feature

## DON'T

- Don't mock the library components or `@tereo-io/react`
- Don't test implementation details: state, hooks' internals, class names
- Don't mock anything in the end-to-end suite

Related skills: `ui`, `test`, `ci`.
