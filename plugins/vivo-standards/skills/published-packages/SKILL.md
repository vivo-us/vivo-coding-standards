---
name: published-packages
description: "Tooling: Section 4. Packages published to npm — the exports map, which dependency field a package belongs in, type tests, README examples that CI runs, and the pack check. Use when adding or changing a published package's public API, exports or dependencies, or when pack:check, readme:check or a type test fails."
---

# Published Packages

The rules are standards 4.6; they apply to every package published to npm (or GitHub Packages, for a
closed-source repository). CI checks all of them.

The published packages are the non-private projects in `nx.json`'s release groups;
`node scripts/release-versions.ts` lists them.

## Exports

- `package.json` `exports` lists each public entry point with `types` and `default`, each built
  from a file in `src/`. `main` and `types` match the `"."` entry.
- A stylesheet or other asset (`"./styles.css": "./dist/styles.css"`) is a plain path to a file
  copied from `src/`, with no `types`.
- A new entry point is a new `exports` key; nothing outside `exports` is public.

## Which Dependency Field

| Field              | Holds                                                                                                      |
| ------------------ | ---------------------------------------------------------------------------------------------------------- |
| `dependencies`     | What the built code imports at runtime                                                                     |
| `peerDependencies` | What the consumer must provide a single copy of: a framework, a client the consumer configures             |
| `devDependencies`  | Everything else: build and test tools, and types used only inside the package (they vanish from the build) |

- A package the published `.d.ts` files import (a client type in an options object, a schema
  library in a generic) is a `peerDependency` even when no runtime code imports it. Mark it
  optional in `peerDependenciesMeta` if only some consumers need it; otherwise a consumer with a
  strict install (pnpm, Yarn PnP) can't resolve the types. If it ships no types of its own, its
  `@types/*` package is declared the same way.
- Never declare a peer nothing imports; npm installs required peers automatically.
- Ranges are caret ranges (`^1.2.0`).
- A new runtime dependency ships to every consumer: check its license first (`licensing` skill).

## Type Tests

`src/tests/*.test-d.ts`, run by the `types` project with Vitest's typecheck, pin the public types
with `expectTypeOf`, so a change that widens one to `any` fails.

```typescript
import { parseDuration } from "../index.js";
import { expectTypeOf, it } from "vitest";

it("returns a number", () => {
  expectTypeOf(parseDuration).returns.toEqualTypeOf<number>();
});
```

## README Examples

README examples are code: `npm run readme:check` extracts every ` ```ts ` block from the published
packages' READMEs, type-checks it against the built package and runs it. An example that can't run
on its own (it needs a server) still has to type-check; keep it honest.

## Package Contents

`npm run pack:check` (after `build`) checks:

- what `npm pack` would ship (no tests);
- that the `exports` map matches the built files;
- that every declared runtime or peer dependency is imported by the built code or its types, and
  that neither imports a package it doesn't declare (or, for the types, that package's `@types/*`
  package when it needs one).

## Troubleshooting

- `pack:check` or `readme:check` says `dist/…` is missing → `npm run build` first.
- `pack:check` reports an undeclared import → add it to the field the table above gives.
- `pack:check` reports an unused dependency → remove it, or move it to `devDependencies`.

## Type I

A Type I application publishes no packages (standards 12.4): its SDK is private, so this skill
doesn't apply to it until it is promoted.

## DO

- Add type tests and a README example with every new public API
- Run `npm run build && npm run pack:check && npm run readme:check` after changing exports or
  dependencies

## DON'T

- Don't import from a published package's internals (`dist/…`, `src/…`) in another package
- Don't put a types-only import in `devDependencies` when the published `.d.ts` files need it

Related skills: `releases`, `licensing`, `test`, `ci`.
