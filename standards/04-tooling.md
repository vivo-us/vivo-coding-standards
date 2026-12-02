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

| Script                                        | Checks                                                                                                                                  | Fix                    |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| `format:check`                                | Prettier                                                                                                                                | `npm run format`       |
| `sort-imports:check`                          | Import order, with the shared `scripts/sort-imports.ts` ([4.7](#47-shared-scripts)): single-line imports longest first, then multi-line | `npm run sort-imports` |
| `lint`                                        | ESLint                                                                                                                                  | —                      |
| `check` (per package, `nx run-many -t check`) | `tsc --noEmit`                                                                                                                          | —                      |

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

## 4.6 Published packages

Applies to every package published to npm.

- **Exports.** `package.json` `exports` lists each public entry point with `types` and `default`,
  each built from a file in `src/`; `main` and `types` match the `"."` entry. A stylesheet or other
  asset (`"./styles.css": "./dist/styles.css"`) is a plain path to a file copied from `src/`, with
  no `types`. CI checks this.
- **Dependencies.**
  - `dependencies`: what the built code imports at runtime.
  - `peerDependencies`: what the consumer must provide a single copy of (a framework, a client
    the consumer configures). Never a package nothing imports; npm installs required peers
    automatically.
  - A package the published `.d.ts` files import (a client type in an options object, a schema
    library in a generic) is a `peerDependency` even when no runtime code imports it, marked
    optional in `peerDependenciesMeta` if only some consumers need it; otherwise a consumer with
    a strict install (pnpm, Yarn PnP) can't resolve the types. If that package ships no types of
    its own, its `@types/*` package is declared the same way.
  - `devDependencies`: everything else, including packages needed only to build or test, and
    types used only inside the package (they disappear from the build).
  - Ranges are caret ranges (`^1.2.0`).
  - CI fails when a declared runtime or peer dependency is imported by neither the built code nor
    its types, or when either imports a package it doesn't declare (or, for the types, that
    package's `@types/*` package when it needs one).
- **README examples** are code: CI extracts every ` ```ts ` block from the READMEs, type-checks it
  against the built package and runs it.
- **Type-level tests** (`*.test-d.ts`, run with Vitest's typecheck) pin the public types, so a
  change that widens one to `any` fails CI.

## 4.7 Shared scripts

The scripts behind the required checks have **one canonical copy**, in this repository's
[`shared/scripts/`](../shared/scripts/). Every repository carries identical copies at
`scripts/<name>`. A diff against this repository shows drift; a change goes here first and is then
copied out.

| Script                     | Run by                               | Does                                                                                              |
| -------------------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------- |
| `sort-imports.ts`          | `sort-imports`, `sort-imports:check` | Sorts imports by length ([code style](code-style.md#import-ordering))                             |
| `check-licenses.ts`        | `license:check`                      | Production dependency licenses against the allowlist ([1.3](01-licensing.md#13-third-party-code)) |
| `check-pack.ts`            | `pack:check`                         | A published package's contents, exports and dependencies ([4.6](#46-published-packages))          |
| `check-readme-examples.ts` | `readme:check`                       | Type-checks and runs README examples ([4.6](#46-published-packages))                              |
| `release-versions.ts`      | `pack:check`, `publish.yml`          | Lists the released packages and their versions                                                    |

Scripts are TypeScript, run directly by Node (`node scripts/<name>.ts`), which strips the types
when it loads them: no `tsx` and no build step. Because Node strips types without checking or
transforming anything, scripts follow its rules, and `tsconfig.scripts.json` enforces them:

- **Type-checked separately.** Node runs a script with type errors, so the `check` script runs
  `tsc -p tsconfig.scripts.json`.
- **Erasable syntax only** (`erasableSyntaxOnly`): no `enum`, `namespace`, constructor parameter
  properties or legacy decorators.
- **`import type` for types** (`verbatimModuleSyntax`), so Node never tries to load a type at
  run time.
- **`.ts` extensions on a script's local imports** (`./lib.ts`, with
  `allowImportingTsExtensions`), unlike package source, which imports `.js` and is compiled.
- **No `paths` aliases**: Node ignores `tsconfig.json` at run time.

Package source isn't run this way. Servers, SDKs and libraries are compiled by `tsc` and keep `.js`
import extensions (4.1); a service's `dev` script runs its source with `tsx`, which resolves those.

This repository's CI checks that the templates' copies are identical (`node
scripts/shared-files.ts --check`).
