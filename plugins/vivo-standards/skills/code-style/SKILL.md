---
name: code-style
description: "Tooling: Section 4. TypeScript and code style for every package: strict mode, ESM and import extensions, Zod at every boundary, import type, no any, naming, error handling and import order. Use whenever writing or editing TypeScript in any package; apply automatically, not just when invoked."
---

# Code Style

The rules are standards 4.1 and 4.3, with the full reference in the standards repository's
`standards/code-style.md`. They apply to every package: servers, SDKs, libraries, UIs and scripts.
CI fails on formatting, import order, lint and type errors; the rest is caught in review.

## Modules and Imports (4.1)

- Every package is ESM (`"type": "module"`) and TypeScript in strict mode.
- **Node packages** (servers, SDKs, libraries) use `.js` on every relative import, directory
  imports included: `./oauth/index.js`, never `./oauth` or `./oauth.ts`.
- **Vite UIs** use the `@/` alias for `src/` and no extensions: `@/features/projects`.
- **Scripts** in `scripts/` are the exception: Node runs them directly, so their local imports use
  `.ts` (4.7).
- Imports are sorted by line length, longest first; single-line imports before multi-line ones.
  `npm run sort-imports` fixes the order. Side-effect imports that must come first
  (`import "./preload.js"`) stay first.

## TypeScript (4.3)

- **Zod validates every value that crosses a boundary**: request bodies, params and queries,
  environment variables, files and messages read from outside. Parse at the boundary, then use the
  inferred type (recommended: don't cast it).
- **`import type`** for type-only imports.
- **No `any`.** Use `unknown` and narrow it, or a real type. Where `any` truly can't be avoided, a
  comment says why.

## Naming

| Thing                      | Convention                                     | Example                                  |
| -------------------------- | ---------------------------------------------- | ---------------------------------------- |
| Variables, functions       | camelCase                                      | `getUserById`, `isActive`                |
| Classes, interfaces, types | PascalCase                                     | `CoreClient`, `AuditLogEntry`            |
| React components           | PascalCase                                     | `ProjectList`                            |
| Files (back end)           | camelCase                                      | `projectAccess.ts`                       |
| Files (front end)          | PascalCase for components, camelCase for hooks | `ProjectList.tsx`, `useCreateProject.ts` |
| Database fields            | camelCase in Prisma, snake_case in Postgres    | `createdAt` → `created_at`               |
| Environment variables      | SCREAMING_SNAKE_CASE                           | `REDIS_URL`                              |

## Errors

- Never swallow an error. Rethrow it, or log it if you can't.
- Log the error itself under `err`: `logger.error({ err }, "msg")`, never its message and never
  under `error`. ESLint refuses both.
- In a service, throw the classes in `utils/errors.ts`; never `res.status(…).json(…)` (`backend`
  skill).
- Best-effort calls catch and log, never propagate. Anything that must happen goes through the
  outbox in the caller's transaction (`outbox` skill).

## Formatting

Prettier, the same settings everywhere: 2-space indent, semicolons, double quotes, ES5 trailing
commas. Run `npm run format`; don't hand-format.

## DO

- Validate external input with Zod where it enters
- Use `import type` for types and `.js` on relative imports in Node packages
- Run `npm run format` and `npm run sort-imports` before committing

## DON'T

- Don't use `any`; and, as a recommendation, don't cast with `as` to get past a type error
- In a service, don't read `process.env` in `src/` outside the env schema; `telemetry/`, which
  loads before it, is the one exception (standards 5.1)
- Don't log an error's message instead of the error

Related skills: `comments`, `dev`, `backend`, `ui`.
