# CLAUDE.md

Guidance for Claude Code when working in this repository.

## Project overview

**exampleo** is a small TypeScript library that parses and formats human-readable durations
(`"1h30m"` ⇄ `5400000`). It publishes one package, `@exampleo-io/core`, to npm. Read
[README.md](README.md) first; its _Current state_ section lists what is done and what is not.

## Layout

| Path                       | Holds                                                                                                                                                  |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `packages/core/src/`       | The library; `index.ts` is its only public entry                                                                                                       |
| `packages/core/src/tests/` | Unit tests, mirroring `src/` (not published)                                                                                                           |
| `scripts/`                 | `sort-imports.ts`, `check-licenses.ts`, `check-pack.ts`, `check-readme-examples.ts`, `release-versions.ts` (shared; change them in the standards repo) |
| `.github/workflows/`       | CI, version-plan check, version-bump PR, publish, PR labels                                                                                            |
| `.nx/version-plans/`       | Pending version plans                                                                                                                                  |

## Key conventions

- This repository follows the
  [VIVO coding standards](https://github.com/vivo-us/vivo-coding-standards). The `vivo-standards` Claude Code plugin
  (`.claude/settings.json`) carries them as skills, each naming its section.
- ESM only, TypeScript strict, `.js` extensions on relative imports.
- Imports sorted by length (`npm run sort-imports`); Prettier; `import type` for types; no `any`.
- `engines.node` is a minimum (`>=22`), so don't use APIs newer than Node 22.
- Every change to the published package needs a version plan; breaking changes are `major`.
- Comments follow the `comments` skill.

## Local development

```sh
npm ci
npm run build && npm run test:unit
```

The `dev` skill lists every command; the `ci` skill lists the pre-PR checks.

## What not to do

- Don't add runtime dependencies without need; each one ships to every consumer and must pass the
  license check.
- Don't publish by hand. Releases go through the version-bump PR and `publish.yml`.
