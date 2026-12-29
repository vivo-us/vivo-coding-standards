# 2. Repository files and GitHub settings

Applies to: **every repository**, except where a rule is marked open source only. The
[`repository`](https://github.com/vivo-us/vivo-coding-standards/blob/v1.0.0/plugins/vivo-standards/skills/repository/SKILL.md) and [`pr-description`](https://github.com/vivo-us/vivo-coding-standards/blob/v1.0.0/plugins/vivo-standards/skills/pr-description/SKILL.md)
skills carry the detail.

## 2.1 Required files

| File                               | Contents                                                                                                       |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `README.md`                        | The set outline in 2.2                                                                                         |
| `LICENSE`, `NOTICE`                | [Section 1](01-licensing.md)                                                                                   |
| `CONTRIBUTING.md`                  | Setup, the checks to run before a PR, branch naming, version plans, and the contribution-license line from 1.4 |
| `SECURITY.md`                      | [Section 10](10-security.md)                                                                                   |
| `CLAUDE.md`                        | [Section 9](09-claude-tooling.md)                                                                              |
| `vivo-standards.json`              | The repository's type and standards version ([12.3](https://github.com/vivo-us/vivo-coding-standards/blob/v1.0.0/standards/12-application-types.md#123-the-project-file))             |
| `.claude/settings.json`            | The VIVO plugins this repository enables ([9.2](09-claude-tooling.md#92-skills))                               |
| `.nvmrc`                           | The Node major version used for development ([Section 4](04-tooling.md))                                       |
| `.editorconfig`                    | 2-space indent, LF, UTF-8, trim trailing whitespace, final newline                                             |
| `.github/CODEOWNERS`               | 2.5                                                                                                            |
| `.github/pull_request_template.md` | 2.4                                                                                                            |
| `.github/workflows/labels.yml`     | 2.4                                                                                                            |

Other top-level folders (beyond `packages/`, `charts/`, `docker/`, `docs/`, `scripts/` and the
dot-folders) are allowed when the README says what each one holds.

## 2.2 README outline

Sections in this order. Leave out a section that has nothing to say (a library has no
"Deploy"), but don't reorder or rename them, and don't add others: fold anything else into the
section it belongs to, or move it to `docs/`.

1. **`# <Product>`**: one paragraph saying what it is and who uses it. If the name is a Greek word,
   give its meaning ([Section 3](03-naming-and-packages.md)).
2. **`## Packages`**: a table of the workspace packages, whether each is published, and where.
3. **`## Getting started`**: the shortest path from clone to running, then local development.
4. **`## Deploy`**: services only. Image, Helm chart, required configuration.
5. **`## Documentation`**: links into `docs/`.
6. **`## Current state`**: what is done, what isn't, and what is known to be missing. Kept true
   on every PR that changes it.
7. **`## License`**: "Apache-2.0. See [LICENSE](https://github.com/vivo-us/vivo-coding-standards/tree/v1.0.0/standards/LICENSE) and [NOTICE](https://github.com/vivo-us/vivo-coding-standards/tree/v1.0.0/standards/NOTICE)."

## 2.3 Branches and merging

- The default branch is `master`.
- One branch ruleset on `master`: no direct pushes, no force pushes, a pull request with passing
  CI and code-owner approval (2.5) required to merge. A Type I application needs a code owner's
  approval only for the files [12.5](https://github.com/vivo-us/vivo-coding-standards/blob/v1.0.0/standards/12-application-types.md#125-type-i-rules) lists.
- **Squash merge only.** Turn merge commits and rebase merging off in the repository settings, and
  set the squash commit message to the PR's title and description, so each commit on `master` is
  titled as in 2.4.
- **Automatically delete head branches** after merge.
- **Branch names** are `<prefix>/<description>`: lowercase, words joined by hyphens, optionally
  led by the issue number (`feature/42-websocket-rooms`, `bugfix/stale-etag`). The prefix is
  `feature/`, `bugfix/`, `hotfix/` or `chore/` (docs, refactoring, tests, CI, dependencies);
  `labels.yml` labels the PR from it. Branches opened by automation (`release/`, `dependabot/`)
  are exempt.

## 2.4 Pull requests

- **PR titles are [Conventional Commits](https://www.conventionalcommits.org/) headers**, since
  the title becomes the squashed commit on `master`: `<type>[(<scope>)][!]: <summary>`.
  - `<type>` is one of `feat`, `fix`, `perf`, `refactor`, `docs`, `test`, `build`, `ci`, `chore`
    or `revert`.
  - `<scope>` is optional: the package or area (`feat(sdk): …`, `fix(projects): …`).
  - `!` marks a breaking change (`feat(sdk)!: …`); it needs a `major` version plan (7.2).
  - `<summary>` is imperative, starts lowercase unless it begins with a name, and has no trailing
    period. The whole title is at most 72 characters. Issue numbers go in the description.
  - Example: `feat(projects): add per-organization websocket rooms`.
- Every repository has `.github/pull_request_template.md` with these sections: **Description**,
  **Changes Made**, **Version Plan** (with the repo's own list of packages that need one),
  **Testing**, **Additional Notes**.
- PR descriptions are written with the [`pr-description`](https://github.com/vivo-us/vivo-coding-standards/blob/v1.0.0/plugins/vivo-standards/skills/pr-description/SKILL.md)
  skill and kept under 5,000 characters. Sections the template marks **REQUIRED** are always
  filled in; an **OPTIONAL** section with nothing to say is removed.
- **PR size.** Once any package in the repository is at 1.0.0 or later, a PR changes at most
  **5,000 lines**, and is kept under **2,000** where possible. While every package is below 1.0.0,
  the product isn't in production and a PR may be any size.
  - Lines are additions plus deletions, without generated files: `package-lock.json`, Prisma
    migrations, `openapi/bundled-openapi.yaml`, `CHANGELOG.md`, test snapshots and, in this
    repository, `plugins/*/standards/`.
  - A maintainer may open a PR over 5,000 lines by labelling it `large-pr` and saying in its
    description why it can't be split.
  - An AI agent doesn't open or grow a PR past 5,000 lines without the explicit approval of the
    developer it works for; it proposes how to split the work instead.
- `.github/workflows/labels.yml` (copy it from this repository) fails a PR whose branch name or
  title breaks these rules, or that is over 5,000 lines without the `large-pr` label, and warns on
  one over 2,000. It labels the PR `feature`, `bugfix`, `hotfix` or `chore` from the branch prefix.

## 2.5 CODEOWNERS

`.github/CODEOWNERS` names the repository's maintainers for `*`. The branch ruleset requires a code
owner's approval to merge. A Type I application's CODEOWNERS is described in
[12.5](https://github.com/vivo-us/vivo-coding-standards/blob/v1.0.0/standards/12-application-types.md#125-type-i-rules).

## 2.6 About box _(open source only; see [11](11-closed-source.md))_

- **Description**: one line saying what the product does. Required.
- **Topics**: always `vivo-open-source` and `typescript`; then one of `service`, `library` or
  `ui-library`; then `tereo-app` for services built on Tereo; then a few topics about what it
  does (`rate-limiting`, `chat`, `sql`, …).
