# 4. Tooling and code style

Applies to: **every repository**. The full reference for formatting, naming, error handling,
imports and CSS is [code-style.md](code-style.md); this section lists the requirements.

## 4.1 Monorepo, TypeScript, ESM

- npm workspaces with **Nx** for tasks and releases, even with a single package.
- **TypeScript in strict mode** for every package.
- **ESM only**: every package is `"type": "module"`.
- **Imports in Node packages** (servers, SDKs, libraries) use `.js` extensions on relative imports,
  directory imports included (`./oauth/index.js`, not `./oauth`).
- **Imports in Vite UIs** use the `@/` alias for `src/` and no extensions
  (`@/features/projects`), since Vite resolves them.

## 4.2 Formatting and lint

The same Prettier settings in every repository:

```json
{ "trailingComma": "es5", "tabWidth": 2, "semi": true, "singleQuote": false }
```

These checks run in CI ([Section 8](08-ci.md)) and fail the build. Every repository has the same
root scripts:

| Script                                        | Checks                                                           | Fix                    |
| --------------------------------------------- | ---------------------------------------------------------------- | ---------------------- |
| `format:check`                                | Prettier                                                         | `npm run format`       |
| `sort-imports:check`                          | Import order: single-line imports longest first, then multi-line | `npm run sort-imports` |
| `lint`                                        | ESLint                                                           | —                      |
| `check` (per package, `nx run-many -t check`) | `tsc --noEmit`                                                   | —                      |

## 4.3 TypeScript rules

- **Zod** validates every value that crosses a boundary: request bodies, params and queries,
  environment variables, files and messages read from outside.
- **`import type`** for type-only imports.
- **No `any`.** Use `unknown` or a real type. Where `any` can't be avoided, a comment says why.

## 4.4 Node version

| Repository kind          | `engines.node`                                       | `.nvmrc`                                |
| ------------------------ | ---------------------------------------------------- | --------------------------------------- |
| Services (images we run) | Pinned to the current LTS major: `"26.x.x"`          | `26`                                    |
| Published libraries      | A minimum: `">=22"` (the oldest LTS still supported) | `26` (the version used for development) |

Libraries declare a minimum so they don't force their consumers onto one Node major. Both move
when Node's release schedule does: services to a new LTS major once it enters active LTS, and
libraries' minimum once the oldest LTS reaches end-of-life.

## 4.5 Comments

Every repository carries the [`comments`](../skills/comments/SKILL.md) skill. In short: a comment
explains why the code at that spot is the way it is. No narration of the process, no doc blocks
that just restate the code, no change history.
