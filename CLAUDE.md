# CLAUDE.md

Guidance for Claude Code when working in this repository.

## Project overview

The standards every open-source repository in vivo-us follows, as Markdown in `standards/`, and the
Claude Code skills those repositories use, published as plugins from `plugins/`. There is no package to
publish; the standards themselves are versioned (Nx version plans, `CHANGELOG.md`, a `v<version>`
tag and GitHub release per version). Read [README.md](README.md) first; its _Current state_ section lists what
is done.

## Layout

| Path                       | Holds                                                                                                        |
| -------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `standards/NN-<topic>.md`  | One section of the standards each, numbered as in the README                                                 |
| `standards/code-style.md`  | The full code-style reference that section 4 points to                                                       |
| `plugins/<plugin>/skills/` | The shared skills, as the `vivo-standards`, `vivo-service` and `vivo-ui` Claude Code plugins (standards 9.2) |
| `plugins/<plugin>/agents/` | Each plugin's auditor agent; `plugins/<plugin>/standards/` is its generated copy of its sections             |
| `.claude-plugin/`          | The `vivo` plugin marketplace                                                                                |
| `shared/scripts/`          | Canonical copies of the scripts every repository carries (standards 4.7)                                     |
| `templates/<kind>/`        | Runnable template repositories; `scripts/new-repo.ts` generates from them                                    |
| `scripts/`                 | The generator, the template CI runner and the shared-files check                                             |
| `.github/`                 | PR template, CODEOWNERS, CI (Prettier) and the PR label workflow                                             |

## Key conventions

- Every standard was approved by Aaron. **Don't add, drop or change a standard without his
  explicit approval**, even one that looks like an obvious improvement; propose it instead.
- A rule says what is required, where, and how it is enforced. Use "must" sparingly and only for
  requirements; describe recommendations as recommendations.
- Section numbers and headings are linked from issues in other repositories. Don't renumber or
  rename them without updating the links.
- When a standard changes, the skills in `plugins/` that depend on it change in the same PR.
- Every PR that changes a standard, skill, shared script or template carries a version plan
  (`npm run version-plan`). The [`standards-upgrade`](plugins/vivo-standards/skills/standards-upgrade/SKILL.md) skill says
  which bump and how to write its **Upgrade** line.
- After changing a standard, run `npm run plugins:write` to refresh the plugins' copies in
  `plugins/*/standards/`; never edit those copies. CI fails when they are out of step.
- Markdown is formatted with Prettier (`npx prettier@3 --check .`).
- Change a shared script in `shared/`, never in a template, then run
  `node scripts/shared-files.ts --write`.

## Local development

Nothing to install. Check formatting with `npx prettier@3 --check .`.

## What not to do

- Don't describe a single product's internals as a standard; link to that product's docs instead.
- Don't put planning documents or session notes in this repository.
