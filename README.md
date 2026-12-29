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

The canonical Claude Code skills for VIVO's repositories, in [`skills/`](skills/). Every repo
carries the skills that apply to it under `.claude/skills/<name>/`, copied from here and adapted
only where the copy marks a project-specific part. Keeping the rest identical means a diff between
a repo's copy and this folder shows real drift, not rewording.

| Skill                                                      | What it covers                                                                                         | Applies to |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ---------- |
| [`licensing`](skills/licensing/SKILL.md)                   | Section 1: dependency licenses, exceptions, `NOTICE`, copied-in code                                   | All        |
| [`repository`](skills/repository/SKILL.md)                 | Section 2: required files, README outline and Current state, branch names, CODEOWNERS                  | All        |
| [`pr-description`](skills/pr-description/SKILL.md)         | Section 2: fills the repo's PR template from the branch and applies it to the PR                       | All        |
| [`comments`](skills/comments/SKILL.md)                     | Section 4: how to write (and clean up) code comments                                                   | All        |
| [`code-style`](skills/code-style/SKILL.md)                 | Section 4: ESM and imports, Zod at boundaries, no `any`, naming, error handling                        | All        |
| [`dev`](skills/dev/SKILL.md)                               | Section 4: command reference: local stack, tests, Prisma (**template**)                                | All        |
| [`releases`](skills/releases/SKILL.md)                     | Section 7: version plans, bumps, release groups, publishing, released artifacts only (**template**)    | Publishing |
| [`ci`](skills/ci/SKILL.md)                                 | Section 8: the CI steps, running them before a PR, the other workflows (**template**)                  | All        |
| [`security`](skills/security/SKILL.md)                     | Section 10: secrets, reporting and fixing vulnerabilities, scanning                                    | All        |
| [`standards-upgrade`](skills/standards-upgrade/SKILL.md)   | Section 9: what makes a version major, minor or patch, and upgrading a repository                      | All        |
| [`application-types`](skills/application-types/SKILL.md)   | Section 12: Type I or Type II, what Type I skips, credentials, merging, promotion                      | Services   |
| [`test`](skills/test/SKILL.md)                             | Section 4: Vitest, where tests go, how they're named and written (**template**)                        | All        |
| [`published-packages`](skills/published-packages/SKILL.md) | Section 4: exports, dependency fields, type tests, README examples, pack check                         | Publishing |
| [`service-test`](skills/service-test/SKILL.md)             | Section 5: the `int` project, tags and the cap, real Tereo tokens, side effects (**template**)         | Services   |
| [`routes`](skills/routes/SKILL.md)                         | Express route layout: folders mirror the URL, file roles, `:param` folders, registration order         | Services   |
| [`backend`](skills/backend/SKILL.md)                       | Service patterns: validation, errors, auth, db layer, Prisma, migrations, env, logging                 | Services   |
| [`openapi`](skills/openapi/SKILL.md)                       | The multi-file OpenAPI 3.1 spec, linted and bundled                                                    | Services   |
| [`outbox`](skills/outbox/SKILL.md)                         | Audit entries and webhook events through Tereo's outbox, in the mutation's transaction                 | Services   |
| [`new-feature`](skills/new-feature/SKILL.md)               | End-to-end checklist for a feature, declaration to version plan                                        | Services   |
| [`docs`](skills/docs/SKILL.md)                             | How a service's docs are written and kept current: per-area pages, `configuration.md`, `errors.md`     | Services   |
| [`ui`](skills/ui/SKILL.md)                                 | Section 6: Bulletproof React layout, feature boundaries, `@kosmeo-ui/react`, `@tereo-io/react` sign-in | UIs        |
| [`ui-test`](skills/ui-test/SKILL.md)                       | Section 6: component tests and the Playwright end-to-end suite (**template**)                          | UIs        |

A repo may add skills of its own; give them names that don't collide with the ones above.

### Adopting a skill

1. Copy the folder into the repo: `skills/<name>/` → `.claude/skills/<name>/`.
2. Fill in the placeholders:
   - `<service>`, `<schema>`, `<ui>`, `<package>`, `<project>`, `<port>` and the like — in the
     frontmatter (`description`, `paths`) as well as the body. `paths` globs with a placeholder match
     nothing until filled.
   - Every `<!-- project: … -->` comment: replace the comment with the repo's content, or delete it
     when it doesn't apply.
   - `dev`, `test`, `service-test`, `ci`, `releases` and `ui-test` are templates: their header comment says what to fill and what may be dropped;
     delete that comment once done.
3. Keep everything else word for word. If a rule here is wrong for your repo, change it **here** (a PR
   to this repo) rather than in the copy, or record the exception in a `<!-- project: … -->` block with
   its reason.
4. Re-sync when `skills/` changes: diff the repo's copy against it and take every change outside the
   project blocks.

Checking a repo for drift:

```sh
diff -r <standards>/skills/routes <repo>/.claude/skills/routes
```

Everything the diff shows should be inside a project block or a filled placeholder.

### Conventions in the skill files

- Code, paths, identifiers and anything in angle brackets are in backticks.
- Each `SKILL.md` stays under about 300 lines; longer examples go in `examples.md` next to it.
- A skill states the rule and the reason in a line, not the history of how the rule came about.

## Using these standards

- **Starting a repository**: follow every section that applies, and copy the shared skills and
  workflows from here.
- **Changing a standard**: open a PR here, with a version plan. A standard changes here first;
  repositories follow.
- **Versions**: the standards are released as `<major>.<minor>.<patch>`, each with an entry in
  [CHANGELOG.md](CHANGELOG.md) whose **Upgrade** line says what a repository must change. A major
  is something new to adopt or replace; a minor changes what repositories already do (a Node.js
  version, a new rule in an existing section); a patch is wording only. The
  [`standards-upgrade`](skills/standards-upgrade/SKILL.md) skill has the details and the upgrade
  steps.
- **A repository that falls short**: each existing repository has an issue listing its gaps.

## Current state

- Sections 1–12 written. Versioned from 1.0.0 (Nx version plans, [CHANGELOG.md](CHANGELOG.md)).
- Templates: `library` complete (open and closed source); `service` server, SDK, chart and CI
  complete, UI and end-to-end tests in progress.
- Shared skills: `licensing`, `repository`, `pr-description`, `comments`, `code-style`, `security`,
  `dev`, `test`, `ci`, `releases`, `published-packages`, `routes`, `backend`, `openapi`, `outbox`,
  `new-feature`, `docs`, `service-test`, `ui`, `ui-test`, `standards-upgrade` and `application-types`, each covering one section and pointing at the templates as its worked
  example.
- `new-repo.ts --kind service --type 1` generates a Type I application; Template CI builds one.
- Not yet: a check that compares a repository's skills with the copies here.
- Every existing repository has open gaps, tracked in an issue in that repository.

## License

Apache-2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
