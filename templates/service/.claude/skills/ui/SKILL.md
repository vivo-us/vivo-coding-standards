---
name: ui
description: Patterns for this repo's React UI — Bulletproof React layout (app, features, shared code) with strict, lint-enforced feature boundaries, the @/ import alias, @kosmeo-ui/react components and theming, sign-in through @tereo-io/react, react-router, @tanstack/react-query with axios, react-toastify, Font Awesome, one socket hook for live updates, Vite, and Playwright end-to-end tests. Use when creating or editing pages, features, components, hooks, routes, styles, API calls or live updates in the UI.
paths:
  - packages/exampleo-ui/src/**
---

# UI Patterns

A VIVO UI is a **Vite + React** app laid out the Bulletproof React way and built from
[`@kosmeo-ui/react`](https://github.com/vivo-us/kosmeo-ui), installed from npm (standards
section 6). It signs in through Tereo with `@tereo-io/react`, routes with `react-router`, fetches
with `@tanstack/react-query` over `axios`, shows toasts with `react-toastify`, and uses Font Awesome
icons. The same rules apply to a service's UI and to a library's demo app.

<!-- TODO(template-links): the worked example, `templates/service/packages/exampleo-ui/` in the
VIVO coding standards repository, once it is complete. -->

The UI is `packages/exampleo-ui`. The server's image carries its build and serves it at `/`, so
in production it calls the API (`/v1`) and the socket (`/ws`) on its own origin. In development
its Vite dev server runs on 4040 and forwards `/v1`, `/ws` and `/ui-config.json` to the server on
4041 (`VITE_EXAMPLEO_URL`), so the code is the same in both. Sign-in settings (Tereo's URL, the
login client) come from the server at run time, at `/ui-config.json`.

## Layout: `packages/exampleo-ui/src/`

```
main.tsx                    # Mounts <App />; imports "@kosmeo-ui/react/styles.css" once
app/
  provider.tsx              # QueryClientProvider, the Tereo auth provider, ThemeProvider, ToastContainer
  router.tsx                # The route table; pages lazy-loaded from app/routes/
  routes/                   # One file per page or section: composes features, owns no logic
  layouts/                  # App shell: top bar, section layouts with sidebars
features/
  <feature>/
    api/                    # Request functions and react-query hooks for this feature's endpoints
    components/             # Components only this feature uses
    hooks/                  # Hooks only this feature uses
    index.ts                # The feature's public API: what app/ may import
components/                 # Shared components used by several features (built on @kosmeo-ui/react)
hooks/                      # Shared hooks
lib/                        # Configured libraries: auth, axios, query client, realtime, env, theme
utils/                      # Shared pure helpers
testing/                    # Test setup, render helpers, mocks; never imported by app code
```

<!-- TODO(template-links): `templates/service/packages/exampleo-ui/src/` as the layout example. -->

Feature folders are named for what the user does (`projects`, `audit-log`, `file-storage`),
kebab-case. Not every feature needs every subfolder.

**Imports** use the `@/` alias for `src/` and **no extensions** (`@/features/projects`,
`@/lib/api`); Vite resolves them. Relative imports stay inside a folder.

## Boundaries (enforced)

Imports flow one way, **shared → features → app** (standards 6.2):

- **A feature never imports from another feature, not even through its barrel.** Code two
  features need moves to `components/`, `hooks/` or `lib/`; screens that combine features are
  composed in `app/`.
- `app/` imports a feature **only through its barrel** (`@/features/<feature>`), route files
  included. Pages are lazy-loaded at the route level, so the barrel costs nothing.
- Features never import from `app/`.
- Shared code (`components`, `hooks`, `lib`, `types`, `utils`) never imports from `features/` or
  `app/`.

ESLint enforces these with `no-restricted-paths` (from `eslint-plugin-import-x`, or
`eslint-plugin-import` where the repo already uses it). A lint error from this rule is a design
signal: move the code, don't add an exception.

<!-- TODO(template-links): `templates/service/packages/exampleo-ui/eslint.config.js` as the config
to copy. -->

## Components: `@kosmeo-ui/react` First

**Check the library before building anything.** Its catalog (layout, forms, inputs, buttons,
overlays, feedback, data display, navigation, and hooks such as `useInfiniteCursor` and
`useDebouncedValue`) is in its README.

1. **An existing component covers most of it** → use it; compose children, pass slots as props.
2. **A small variation** → ask for a prop on the library component (an issue or PR on
   `vivo-us/kosmeo-ui`), not a fork here.
3. **A genuinely new primitive** → it belongs in `@kosmeo-ui/react` upstream.
4. **An app-specific composition** → `features/<feature>/components/`, or `components/` if several
   features use it, built from library pieces.

Never copy library source into the app or pin a vendored copy: depend on the published package.

## Styling

- **No inline `style={{}}`**: give the element a class and write the rule in a stylesheet next to
  the component. Acceptable only for data-driven values (a user-chosen color fed into a custom
  property, a measured size) and library escape hatches.
- **No hard-coded colors**: every color comes from the library's CSS variables (`--k-*`). Prefer a
  component's `variant` prop (`<Badge variant="danger">`), then a token
  (`var(--k-text-color)`), then `color-mix(in srgb, var(--k-x) 15%, …)` for a tint. A missing token
  is added to the library, under both themes.
- Themes swap by `data-theme="dark"` on `<html>`; the app's brand values go through the library's
  `ThemeProvider`, never by redefining the library's variables in app CSS.
- App classes don't use the library's prefix; pick a short app prefix so the two never collide.

## Sign-in and API Calls

- Sign-in, tokens and refresh are `@tereo-io/react`'s: its provider wraps the app in
  `app/provider.tsx` (configured in `lib/`), `useAuth()` gives the user, and its authenticated
  axios instance makes every call. Never store, attach or refresh tokens by hand.
- Gate screens and actions on the **same permission the API requires**, and still handle the API's
  403: the UI gate is a convenience, not the check.
- Each feature's `api/` holds its request functions and react-query hooks (`useProjects`,
  `useCreateProject`). Query keys start with the feature name. Mutations invalidate the queries
  they change.
- Lists use the library's cursor hooks against `{ data, hasMore, limit, nextCursor }` endpoints.
- Errors come back as `{ error, error_description, issues?, request_id }`: show
  `error_description` (with a fallback) in a toast for an action, or on the form for a submitted
  form, using `issues` for field errors.
- Writes that the API guards with `If-Match` send the `ETag` the UI read; a 412 means refetch and
  let the user retry.

<!-- TODO(template-links): the template's `lib/` auth and API client files, and one feature's
`api/` folder (e.g. `src/features/projects/api/`). -->

## Live Updates (6.5)

- **One socket per tab**, opened by a single hook in `lib/realtime.ts`. It connects to `/ws` with
  `transports: ["websocket"]`, sends the access token from `@tereo-io/react` in the handshake's
  `auth`, and sends a fresh one when it reconnects.
- Features subscribe to rooms (`project:<id>`) **through that hook**, never by opening a socket.
- A message is a hint (`{ type: "project.changed", id }`): it invalidates the matching react-query
  queries. On reconnect the hook invalidates every active query, so the screen refetches what it
  shows. Nothing is replayed.
- Message and room types and room-name helpers come from the service's `-sdk` package.

<!-- TODO(template-links): `templates/service/packages/exampleo-ui/src/lib/realtime.ts` and a
feature hook that subscribes through it. -->

## Routing and Serving (6.4)

- `react-router` (v7): import from `react-router`, **not** `react-router-dom`.
- Routes are declared in `app/router.tsx`; pages live in `app/routes/` and are lazy-loaded.
- Links inside the app use the router's `Link`/`NavLink` (passed as `as={NavLink}` to library
  components); a plain `href` is a full page load.
- A service's UI is built into the service's image and served at `/`; the API stays under `/v1`,
  with `/health`, `/ws` and similar at the root. The UI's routes stay clear of the service's
  reserved prefixes, and a check in the UI's build enforces it.

Reserved prefixes: `/v1`, `/health`, `/ws`, `/assets` and `/ui-config.json`, from
`RESERVED_PREFIXES` in `packages/exampleo/src/utils/ui.ts`. `src/app/routes.test.tsx` reads that
list and checks every route and `public/` file against it; the UI's `check` script runs it.

## Toasts and Icons

- One `ToastContainer` in `app/provider.tsx`, themed to match; call `toast.success(…)` /
  `toast.error(…)` from mutation callbacks. The library's modal overlay sits high in the stacking
  order, so the toast container needs a higher `--toastify-z-index`.
- Icons are Font Awesome (`@fortawesome/react-fontawesome`), imported one by one
  (`import { faTrash } from "@fortawesome/free-solid-svg-icons"`) so the bundle tree-shakes.

## Tests

- **Unit and component tests**: Vitest + Testing Library in jsdom, next to what they test
  (`ProjectList.test.tsx`); setup and render helpers in `src/testing/`. Query by role and
  accessible name, act with `userEvent`, mock the network at the axios boundary, never the library
  components.
- **End-to-end** (6.6): `packages/exampleo-e2e`, Playwright driving the real UI in a browser
  against the real stack (the service, Postgres, Redis and the released Tereo image). It covers
  sign-in and each feature's main flow; CI runs it on every PR that touches the service or its UI.

<!-- TODO(template-links): `templates/service/packages/exampleo-ui/src/testing/` and
`templates/service/packages/exampleo-e2e/` (its Playwright config and one spec). -->

## DO

- Scan `@kosmeo-ui/react` before writing a component; extend upstream before forking
- Keep each feature's API calls, hooks and components inside the feature, exported through its
  `index.ts`
- Use `@/` imports without extensions
- Pull every color from a token or a variant prop
- Use `@tereo-io/react`'s axios instance; gate on the API's permission
- Subscribe to live updates through `lib/realtime.ts`
- Sort imports with `npm run sort-imports`; run `npm run lint` and `npm run check` before a PR

## DON'T

- Never import from another feature (barrel included), or from `app/` into a feature or shared code
- Never inline `style={{}}` for anything but data-driven values; never hard-code a color
- Never import `react-router-dom`
- Never build a component the library already has, or vendor the library's source
- Never handle tokens, refresh or sign-in redirects yourself
- Never open a socket outside `lib/realtime.ts`
- Never call the API with a bare `fetch` or a fresh `axios.create()` outside `lib/`

Related skills: `comments`, `test`, `dev`.
