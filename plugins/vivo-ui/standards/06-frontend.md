# 6. Front-end

Applies to: **every React UI**, both a service's UI and a library's demo app. The [`ui`](https://github.com/vivo-us/vivo-coding-standards/blob/master/plugins/vivo-ui/skills/ui/SKILL.md) skill carries the detail, and [`ui-test`](https://github.com/vivo-us/vivo-coding-standards/blob/master/plugins/vivo-ui/skills/ui-test/SKILL.md) the
tests.

## 6.1 Bulletproof React layout

UIs are laid out the way [Bulletproof React](https://github.com/alan2207/bulletproof-react), by Alan
Alickovic, lays out a React application. This section is the part of it VIVO follows, and where VIVO
differs, so nothing else needs reading.

```text
src/
  app/          provider.tsx, router.tsx, routes/, layouts/ — wires the app together
  features/
    <feature>/  api/, components/, hooks/, index.ts — one folder per product area
  components/   shared components used by more than one feature
  hooks/        shared hooks
  lib/          configured libraries and configuration (API client, query client, auth, theme, config)
  types/        types more than one feature uses
  assets/       images and fonts that components import
  utils/        pure helpers
  testing/      test setup and helpers
  main.tsx
public/         files served as they are (the favicon)
```

- **Features** are named for what the user does (`projects`, `audit-log`), in kebab-case, and have
  only the subfolders they need. A feature's `index.ts` is its public API (6.2).
- **Types** the API returns come from the service's `-sdk` package (3.3); `types/` holds only the
  UI's own types that several features share.
- **State.** Server state lives in react-query (6.3). Everything else is React state, lifted or
  shared through a context in `lib/` or in the feature that owns it. There is no store library
  (Redux, Zustand, Jotai and the like).

Where VIVO differs from Bulletproof React:

| Bulletproof React            | VIVO                                                                                         |
| ---------------------------- | -------------------------------------------------------------------------------------------- |
| `config/` for configuration  | `lib/config.ts`                                                                              |
| `stores/`, with Zustand      | No store library: react-query and React state                                                |
| Kebab-case file names        | PascalCase component files, camelCase hooks and helpers ([code style](https://github.com/vivo-us/vivo-coding-standards/blob/master/standards/code-style.md#naming)) |
| No barrel files              | Each feature's `index.ts` is the only way in (6.2); route-level lazy loading keeps it cheap  |
| MSW to mock the API in tests | Stand-ins for `@tereo-io/react` and `socket.io-client` in `src/testing/` (6.7)               |
| Its suggested libraries      | The stack in 6.3                                                                             |

## 6.2 Feature boundaries, enforced by ESLint

Imports flow one way, **shared → features → app**:

- A feature never imports from another feature, not even through its barrel. Code two features
  need moves to `components/`, `hooks/` or `lib/`; screens that combine features are composed in
  `app/`.
- `app/` imports a feature only through its barrel (`features/<feature>/index.ts`).
- Features never import from `app/`.
- Shared code (`components`, `hooks`, `lib`, `types`, `utils`, `testing`) never imports from
  `features/` or `app/`.

Every UI enforces these rules with `no-restricted-paths` in its ESLint config (from
`eslint-plugin-import-x`, or `eslint-plugin-import` where a repository already uses it). Copy the
service template's config,
[`templates/service/packages/exampleo-ui/eslint.config.js`](https://github.com/vivo-us/vivo-coding-standards/blob/master/templates/service/packages/exampleo-ui/eslint.config.js).

## 6.3 Stack

| Concern                | Use                                                                                                                            |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Build                  | Vite + React                                                                                                                   |
| Components and styling | **`@kosmeo-ui/react`** from npm. Never copy its components into a repository; extend kosmeo-ui instead                         |
| Theming                | CSS variables from `@kosmeo-ui/react`; no hard-coded colors, no inline `style={{}}` ([code style](https://github.com/vivo-us/vivo-coding-standards/blob/master/standards/code-style.md#frontend-css)) |
| Sign-in                | **`@tereo-io/react`**. No hand-rolled OAuth or token handling                                                                  |
| Server state           | `@tanstack/react-query`                                                                                                        |
| HTTP                   | axios                                                                                                                          |
| Routing                | **`react-router`** (v8). Not `react-router-dom`, whose last version is v7                                                      |
| Icons                  | Font Awesome (`@fortawesome/react-fontawesome`)                                                                                |
| Toasts                 | `react-toastify`                                                                                                               |

## 6.4 Shipped inside the service

A service's UI is not deployed on its own:

- It is built into the **service's container image** and served by the service at **`/`**.
- The service's API stays under **`/v1`**. `/health`, `/.well-known` and similar stay at the root.
- The service keeps a list of its reserved path prefixes. The UI's routes must stay clear of them,
  and a unit test in the UI enforces this.
- In development, the UI runs on its own Vite port and calls the service on its port.

## 6.5 Live updates

- A UI opens **one socket per tab** to its service, through a single hook in `lib/` (for example
  `lib/realtime.ts`). The socket `@tereo-io/react` opens to Tereo for live permission changes
  (`live: true`) is Tereo's own and doesn't count against this. It takes the access token from `@tereo-io/react` and sends a fresh one when
  it reconnects.
- Features subscribe to rooms through that hook, never by opening their own socket.
- A message invalidates the matching react-query queries. On reconnect, the hook invalidates every
  active query, so the screen refetches what it shows.
- Message and room types come from the service's `-sdk` package ([5.14](https://github.com/vivo-us/vivo-coding-standards/blob/master/standards/05-backend.md#514-websockets)).

## 6.6 End-to-end tests

A service with a UI has an end-to-end suite in its own package (`packages/<name>-e2e`), using
Playwright to drive the real UI in a browser against the real stack: the service, its database and
Redis, and the released Tereo image. It covers sign-in and the main flow of each feature. CI runs it
on every PR that touches the service or its UI. A Type I application doesn't require one
([12.4](https://github.com/vivo-us/vivo-coding-standards/blob/master/standards/12-application-types.md#124-what-type-i-doesnt-require)).

## 6.7 Component tests

Every UI tests its components, following [4.8](https://github.com/vivo-us/vivo-coding-standards/blob/master/standards/04-tooling.md#48-tests) (recommended rather than
required for a Type I application, [12.4](https://github.com/vivo-us/vivo-coding-standards/blob/master/standards/12-application-types.md#124-what-type-i-doesnt-require)):

- **Vitest with Testing Library** (`@testing-library/react`, `@testing-library/user-event`) in
  jsdom.
- Test files sit **next to what they test** (`ProjectList.test.tsx`); setup and render helpers live
  in `src/testing/`.
- Tests find elements by role and accessible name and act through `userEvent`. They replace only the
  edge of the network: `@tereo-io/react` (sign-in and the axios instance it provides) and
  `socket.io-client`, with stand-ins in `src/testing/` whose answers each test sets. They never
  mock `@kosmeo-ui/react` components.

The [`ui-test`](https://github.com/vivo-us/vivo-coding-standards/blob/master/plugins/vivo-ui/skills/ui-test/SKILL.md) skill carries the detail of 6.6 and 6.7.
