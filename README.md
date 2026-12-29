# VIVO Coding Standards

The coding standards every repository in [vivo-us](https://github.com/vivo-us) follows, open
or closed source: how it is licensed, how its repository and code are laid out, which shared VIVO
packages it builds on, and how it is tested, released and secured. They are drawn from the
open-source products already published in vivo-us, and come with templates to start a new
repository from.

Every rule applies to every repository unless it is marked _open source only_; [section
11](standards/11-closed-source.md) says what a closed-source repository does instead.

## Standards

| #   | Section                                                                                                                                              | Applies to                           |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| 1   | [Licensing](standards/01-licensing.md): Apache-2.0, NOTICE, third-party licenses, contributions                                                      | All (1.1, 1.2, 1.4 open source only) |
| 2   | [Repository files and GitHub settings](standards/02-repository.md): required files, README outline, merging, CODEOWNERS                              | All                                  |
| 3   | [Naming and packages](standards/03-naming-and-packages.md): product names, npm scopes, a service's packages                                          | All                                  |
| 4   | [Tooling and code style](standards/04-tooling.md): Nx, TypeScript, Prettier, lint, Node versions, tests ([full code style](standards/code-style.md)) | All                                  |
| 5   | [Back-end services](standards/05-backend.md): entry files, routes, database, Tereo auth, outbox, deployment, high availability, websockets           | Services                             |
| 6   | [Front-end](standards/06-frontend.md): Bulletproof React, kosmeo-ui, Tereo sign-in, live updates, UI tests                                           | UIs                                  |
| 7   | [Releases](standards/07-releases.md): version plans, release groups, npm trusted publishing                                                          | Published packages and images        |
| 8   | [CI](standards/08-ci.md): the required jobs                                                                                                          | All                                  |
| 9   | [Claude and agent tooling](standards/09-claude-tooling.md): CLAUDE.md, shared skills                                                                 | All                                  |
| 10  | [Security](standards/10-security.md): reporting, secrets, scanning                                                                                   | All                                  |
| 11  | [Closed-source repositories](standards/11-closed-source.md): license, private packages, internal security reporting                                  | Closed source                        |
| 12  | [Application types](standards/12-application-types.md): Type I (user-built) and Type II applications, `vivo-standards.json`, promotion               | Services                             |

## Templates

Complete, runnable repositories that follow every standard here, for a made-up product called
`exampleo`. Start a new repository from one instead of copying from existing products.

| Template                                 | What it is                                                                          |
| ---------------------------------------- | ----------------------------------------------------------------------------------- |
| [`templates/service`](templates/service) | A service on Tereo: server, SDK, UI, end-to-end tests, Docker images and Helm chart |
| [`templates/library`](templates/library) | A published TypeScript library                                                      |

```sh
npm ci
npm run new-repo -- --kind service --name foreo --out ../foreo            # with a UI
npm run new-repo -- --kind service --name foreo --no-ui --out ../foreo    # without one
npm run new-repo -- --kind library --name foreo --out ../foreo
npm run new-repo -- --kind library --name foreo --private --out ../foreo  # closed source (section 11)
```

The generator renames `exampleo` throughout, removes what `--no-ui` and `--private` leave out,
and formats the result. This repository's CI generates every variant and runs its full CI on each
pull request, so the templates can't fall behind the standards.

Shared scripts the templates carry live once, in [`shared/scripts/`](shared/scripts)
([4.7](standards/04-tooling.md#47-shared-scripts)).

## Skills

The Claude Code skills for VIVO's repositories, published as three plugins from this repository's
marketplace, `vivo` ([`.claude-plugin/marketplace.json`](.claude-plugin/marketplace.json)):
`vivo-standards` for every repository, `vivo-service` for services and `vivo-ui` for repositories
with a UI (standards 9.2). Repositories don't copy them: they enable the plugins in
`.claude/settings.json`, and everyone gets the latest release.

**Installing**, once per machine, for every repository:

```text
/plugin marketplace add vivo-us/vivo-coding-standards
/plugin install vivo-standards@vivo
/plugin install vivo-service@vivo
/plugin install vivo-ui@vivo
```

Turn on auto-update for `vivo` under `/plugin` → Marketplaces if you added it by hand; a repository's
`.claude/settings.json` turns it on for you. A CodeHQ machine has all three installed.

| Skill                                                                             | What it covers                                                                                         | Applies to |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ---------- |
| [`licensing`](plugins/vivo-standards/skills/licensing/SKILL.md)                   | Section 1: dependency licenses, exceptions, `NOTICE`, copied-in code                                   | All        |
| [`repository`](plugins/vivo-standards/skills/repository/SKILL.md)                 | Section 2: required files, README outline and Current state, branch names, CODEOWNERS                  | All        |
| [`pr-description`](plugins/vivo-standards/skills/pr-description/SKILL.md)         | Section 2: fills the repo's PR template from the branch and applies it to the PR                       | All        |
| [`comments`](plugins/vivo-standards/skills/comments/SKILL.md)                     | Section 4: how to write (and clean up) code comments                                                   | All        |
| [`code-style`](plugins/vivo-standards/skills/code-style/SKILL.md)                 | Section 4: ESM and imports, Zod at boundaries, no `any`, naming, error handling                        | All        |
| [`dev`](plugins/vivo-standards/skills/dev/SKILL.md)                               | Section 4: command reference: local stack, tests, Prisma                                               | All        |
| [`releases`](plugins/vivo-standards/skills/releases/SKILL.md)                     | Section 7: version plans, bumps, release groups, publishing, released artifacts only                   | Publishing |
| [`ci`](plugins/vivo-standards/skills/ci/SKILL.md)                                 | Section 8: the CI steps, running them before a PR, the other workflows                                 | All        |
| [`security`](plugins/vivo-standards/skills/security/SKILL.md)                     | Section 10: secrets, reporting and fixing vulnerabilities, scanning                                    | All        |
| [`standards-upgrade`](plugins/vivo-standards/skills/standards-upgrade/SKILL.md)   | Section 9: what makes a version major, minor or patch, and upgrading a repository                      | All        |
| [`application-types`](plugins/vivo-service/skills/application-types/SKILL.md)     | Section 12: Type I or Type II, what Type I skips, credentials, merging, promotion                      | Services   |
| [`test`](plugins/vivo-standards/skills/test/SKILL.md)                             | Section 4: Vitest, where tests go, how they're named and written                                       | All        |
| [`published-packages`](plugins/vivo-standards/skills/published-packages/SKILL.md) | Section 4: exports, dependency fields, type tests, README examples, pack check                         | Publishing |
| [`service-test`](plugins/vivo-service/skills/service-test/SKILL.md)               | Section 5: the `int` project, tags and the cap, real Tereo tokens, side effects                        | Services   |
| [`routes`](plugins/vivo-service/skills/routes/SKILL.md)                           | Express route layout: folders mirror the URL, file roles, `:param` folders, registration order         | Services   |
| [`backend`](plugins/vivo-service/skills/backend/SKILL.md)                         | Service patterns: validation, errors, auth, db layer, Prisma, migrations, env, logging                 | Services   |
| [`openapi`](plugins/vivo-service/skills/openapi/SKILL.md)                         | The multi-file OpenAPI 3.1 spec, linted and bundled                                                    | Services   |
| [`outbox`](plugins/vivo-service/skills/outbox/SKILL.md)                           | Audit entries and webhook events through Tereo's outbox, in the mutation's transaction                 | Services   |
| [`new-feature`](plugins/vivo-service/skills/new-feature/SKILL.md)                 | End-to-end checklist for a feature, declaration to version plan                                        | Services   |
| [`docs`](plugins/vivo-service/skills/docs/SKILL.md)                               | How a service's docs are written and kept current: per-area pages, `configuration.md`, `errors.md`     | Services   |
| [`ui`](plugins/vivo-ui/skills/ui/SKILL.md)                                        | Section 6: Bulletproof React layout, feature boundaries, `@kosmeo-ui/react`, `@tereo-io/react` sign-in | UIs        |
| [`ui-test`](plugins/vivo-ui/skills/ui-test/SKILL.md)                              | Section 6: component tests and the Playwright end-to-end suite                                         | UIs        |

Each plugin also has an auditor agent for its sections: `standards-auditor`, `service-auditor` and
`ui-auditor`. Ask Claude to audit a repository or a branch against the standards and it runs the
enabled ones in parallel; they report and don't change anything (standards 9.2). Each plugin
carries a copy of its sections of the standards, in `plugins/<plugin>/standards/`, generated by
`npm run plugins:write`.

A repository may add skills of its own in `.claude/skills/`; give them names that don't collide with
the ones above. A change to a shared skill is made here and reaches every repository with the next
release.

### Conventions in the skill files

- Code, paths, identifiers and anything in angle brackets are in backticks.
- Each `SKILL.md` stays under about 300 lines; longer examples go in `examples.md` next to it.
- A skill states the rule and the reason in a line, not the history of how the rule came about.

## Using these standards

- **Starting a repository**: generate it from a template (`npm run new-repo`), follow every
  section that applies, and install the `vivo-*` plugins it enables (9.2).
- **Changing a standard**: open a PR here, with a version plan. A standard changes here first;
  repositories follow.
- **Versions**: the standards are released as `<major>.<minor>.<patch>`, each with an entry in
  [CHANGELOG.md](CHANGELOG.md) (and the
  [GitHub releases](https://github.com/vivo-us/vivo-coding-standards/releases)) whose **Upgrade** line says what a repository must change. A major
  is something new to adopt or replace; a minor changes what repositories already do (a Node.js
  version, a new rule in an existing section); a patch is wording only. The
  [`standards-upgrade`](plugins/vivo-standards/skills/standards-upgrade/SKILL.md) skill has the details and the upgrade
  steps.
- **A repository that falls short**: each existing repository has an issue listing its gaps.

## Current state

- Sections 1–12 written. Versioned from 1.0.0 (Nx version plans, [CHANGELOG.md](CHANGELOG.md)).
- Templates: `library` complete (open and closed source); `service` server, SDK, chart and CI
  complete, UI and end-to-end tests in progress.
- Shared skills: `licensing`, `repository`, `pr-description`, `comments`, `code-style`, `security`,
  `dev`, `test`, `ci`, `releases`, `published-packages`, `routes`, `backend`, `openapi`, `outbox`,
  `new-feature`, `docs`, `service-test`, `ui`, `ui-test`, `standards-upgrade` and `application-types`, each covering one section and pointing at the templates as its worked
  example, published as the `vivo-standards`, `vivo-service` and `vivo-ui` plugins, each with an auditor
  agent and a copy of its sections.
- `new-repo.ts --kind service --type 1` generates a Type I application; Template CI builds one.
- Every existing repository has open gaps, tracked in an issue in that repository.

## License

Apache-2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
