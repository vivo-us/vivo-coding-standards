---
name: ui
description: Patterns for this repo's React UI — Bulletproof React layout (app, features, shared code) with enforced feature boundaries, @kosmeo-ui/react components, sign-in through @tereo-io/react, react-router, @tanstack/react-query with axios, react-toastify, Font Awesome, Vite. Use when creating or editing pages, features, components, hooks, routes, styles or API calls in the UI.
paths:
  - packages/exampleo-ui/src/**
---

# UI Patterns

A Vivo UI is a **Vite + React** app laid out the Bulletproof React way and built from
[`@kosmeo-ui/react`](https://github.com/vivo-us/kosmeo-ui), installed from npm. It signs in through
tereo with `@tereo-io/react`, routes with `react-router`, fetches with `@tanstack/react-query` over
`axios`, shows toasts with `react-toastify`, and uses Font Awesome icons.

The UI is `packages/exampleo-ui`. The server serves its build at `/` (its image carries it); the
API stays under `/v1` on the same origin. In development the Vite dev server runs on its own port
and calls the server on 4041, whose `CORS_ORIGINS` must list the dev server's origin.

## Layout — `packages/exampleo-ui/src/`

```
main.tsx                    # Mounts <App />; imports "@kosmeo-ui/react/styles.css" once
app/
  index.tsx                 # <App />: AppProvider + router
  provider.tsx              # QueryClientProvider, the tereo auth provider, ThemeProvider, ToastContainer
  router.tsx                # The route table; pages lazy-loaded from app/routes/
  routes/                   # One file per page or section: composes features, owns no logic
  layouts/                  # App shell: top bar, section layouts with sidebars
features/
  <feature>/
    api/                    # Request functions + react-query hooks for this feature's endpoints
    components/             # Components only this feature uses
    hooks/                  # Hooks only this feature uses
    types.ts                # The feature's types (or api/types.ts for response shapes)
    utils/                  # Helpers only this feature uses
    index.ts                # The feature's public API, if anything outside it may use it
components/                 # Shared components used by several features (built on @kosmeo-ui/react)
hooks/                      # Shared hooks
lib/                        # Configured libraries: auth (@tereo-io/react), axios, query client, env, theme
utils/                      # Shared pure helpers
testing/                    # Test setup, render helpers, mocks — never imported by app code
```

Feature folders are named for what the user does (`webhooks`, `audit-log`, `file-storage`),
kebab-case. Not every feature needs every subfolder.

## Boundaries (enforced)

ESLint `import-x/no-restricted-paths` enforces the one-way flow **shared → features → app**:

- `components/`, `hooks/`, `lib/`, `utils/` import from neither `features/` nor `app/`.
- `features/<x>/` imports from shared code and from itself — **never from another feature** and never
  from `app/`. Two features that need the same thing move it to shared code; two features that need to
  appear together are composed in `app/routes/`.
- `app/` composes features. Outside `app/routes/`, it imports a feature only through its `index.ts`;
  route files may import deep paths so each page lazy-loads as its own chunk.

A lint error from this rule is a design signal, not something to disable: move the code, don't add an
exception.

## Components: `@kosmeo-ui/react` first

**Check the library before building anything.** Its catalog — layout (`Page`, `Card`,
`BorderedSection`, `SectionHeader`, `Row`/`Col`, `AppTopBar`, `SectionLayout`), forms (`Form`,
`FormGrid`, `FormActions`, `DetailField`), inputs, buttons, overlays (`Modal`, `ConfirmationModal`),
feedback (`Alert`, `Badge`, `Spinner`, `EmptyState`, `Tooltip`), data display (`InfiniteScroll`,
`Table`, `DataTable`, `TableCellLink`, `StatCard`), navigation (`Tabs`, `Breadcrumbs`, `Sidebar`) and
hooks (`useInfiniteCursor`, `useInfiniteArchivableCursor`, `usePaginated`, `useLocalStorage`,
`useDebouncedValue`, `useMediaQuery`) — is in the library's README.

1. **An existing component covers ~70%+** → use it; compose children, pass slots as props.
2. **A small variation** → ask for a prop on the library component (an issue or PR on
   `vivo-us/kosmeo-ui`), not a fork here.
3. **A genuinely new primitive** → it belongs in `@kosmeo-ui/react` upstream, not a one-off here.
4. **An app-specific composition** → `features/<feature>/components/`, or `components/` if several
   features use it, built from library pieces.

Never copy library source into the app, and never pin a vendored copy: depend on the published
package.

## Styling

**Inline styles are forbidden except as a last resort.** Give the element a class and write the rule
in a stylesheet next to the component.

- Inline `style={{ … }}` can't be themed, defeats hover/focus states and media queries, and lets
  hardcoded colors slip past review. Acceptable only for data-driven values (a user-chosen color, a
  measured position or width).
- **All colors come from the library's `--k-*` CSS variables** — never hex/rgb/hsl literals or named
  colors (`white`). Prefer a component's `variant` prop (`<Badge variant="danger">`), then a token
  (`var(--k-text-color)`, `var(--k-border-color)`), then `color-mix(in srgb, var(--k-x) 15%, …)` for a
  tint.
- Themes swap by `data-theme="dark"` on `<html>`; the app's brand values go through the library's
  `ThemeProvider` (`theme={{ light, dark }}`), never by redefining `--k-*` in app CSS.
- App classes don't use the library's `k-` prefix; pick a short app prefix so the two never collide.

## Sign-in and API calls

- Sign-in, tokens and refresh are `@tereo-io/react`'s: wrap the app in its auth provider (in
  `app/provider.tsx`, configured in `lib/auth/`), read the user with `useAuth()`, and get the
  authenticated axios instance from `useApi()` (`usePublicApi()` for anonymous calls). Never store or
  attach tokens by hand.
- Gate screens and actions on the **same permission the API requires** (`hasPermission`), and still
  handle the API's 403 — the UI gate is a convenience, not the check.
- Each feature's `api/` holds its request functions and react-query hooks
  (`useProjects`, `useCreateProject`). Query keys start with the feature name. Mutations invalidate the
  queries they change.
- Lists use the library's cursor hooks against `{ data, hasMore, limit, nextCursor }` endpoints:
  `useInfiniteCursor` into `InfiniteScroll`.
- Errors come back as `{ error, error_description }`: show `error_description` (with a fallback) in a
  toast for actions, or the form's `error` for a submitted form.

## Routing

- `react-router` (v7) — import from `react-router`, **not** `react-router-dom`.
- Routes are declared in `app/router.tsx`; pages live in `app/routes/` and are lazy-loaded.
- Links inside the app use the router's `Link`/`NavLink` (passed as `as={NavLink}` to library
  components); a plain `href` handed to a library component is a full page load and must carry the
  app's base path.

Reserved prefixes: `/v1`, `/health` and `/ws`, from `RESERVED_PREFIXES` in
`packages/exampleo/src/utils/ui.ts`.

## Toasts and icons

- One `ToastContainer` in `app/provider.tsx`, themed to match; call `toast.success(…)` /
  `toast.error(…)` from mutation callbacks. The library's `Modal` overlay is `z-index: 9999`, so the
  toast container needs a higher one (`--toastify-z-index`).
- Icons are Font Awesome (`@fortawesome/react-fontawesome` with the solid set), imported one by one
  (`import { faTrash } from "@fortawesome/free-solid-svg-icons"`) so the bundle tree-shakes.

## DO

- Scan `@kosmeo-ui/react` before writing a component; extend upstream before forking
- Keep each feature's API calls, hooks, components and types inside the feature
- Pull every color from a token or a variant prop
- Get the axios instance from `@tereo-io/react`; gate on the API's permission
- Test components and hooks with Vitest and Testing Library (see the `test` skill)
- Sort imports with `npm run sort-imports`; run `npm run lint` and `npm run check` before a PR

## DON'T

- Never import across features, or from `app/` into a feature or shared code
- Never inline `style={{}}` for anything but data-driven values; never hardcode a color
- Never import `react-router-dom`
- Never build a component the library already has, or vendor the library's source
- Never handle tokens, refresh or sign-in redirects yourself
- Never call the API with a bare `fetch` or a fresh `axios.create()` outside `lib/`

## Related skills

- `comments` — comment rules for any code here
- `test` — where UI tests go and how to run them
