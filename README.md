# Vivo Open Source Standards

The standards every open-source repository in [vivo-us](https://github.com/vivo-us) follows: how
it is licensed, how its repository and code are laid out, which shared Vivo packages it builds on,
and how it is tested, released and secured. They are drawn from the open-source products already
published in vivo-us.

## Standards

| #   | Section                                                                                                                                       | Applies to                    |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| 1   | [Licensing](standards/01-licensing.md): Apache-2.0, NOTICE, third-party licenses, contributions                                               | All                           |
| 2   | [Repository files and GitHub settings](standards/02-repository.md): required files, README outline, merging, CODEOWNERS                       | All                           |
| 3   | [Naming and packages](standards/03-naming-and-packages.md): product names, npm scopes, a service's packages                                   | All                           |
| 4   | [Tooling and code style](standards/04-tooling.md): Nx, TypeScript, Prettier, lint, Node versions ([full code style](standards/code-style.md)) | All                           |
| 5   | [Back-end services](standards/05-backend.md): entry files, routes, database, Tereo auth, outbox, deployment                                   | Services                      |
| 6   | [Front-end](standards/06-frontend.md): Bulletproof React, kosmeo-ui, Tereo sign-in                                                            | UIs                           |
| 7   | [Releases](standards/07-releases.md): version plans, release groups, npm trusted publishing                                                   | Published packages and images |
| 8   | [CI](standards/08-ci.md): the required jobs                                                                                                   | All                           |
| 9   | [Claude and agent tooling](standards/09-claude-tooling.md): CLAUDE.md, shared skills                                                          | All                           |
| 10  | [Security](standards/10-security.md): reporting, secrets, scanning                                                                            | All                           |

## Skills

The canonical Claude Code skills for Vivo's repositories, in [`skills/`](skills/). Every repo
carries the skills that apply to it under `.claude/skills/<name>/`, copied from here and adapted
only where the copy marks a project-specific part. Keeping the rest identical means a diff between
a repo's copy and this folder shows real drift, not rewording.

| Skill                                              | What it covers                                                                                 | Applies to |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ---------- |
| [`comments`](skills/comments/SKILL.md)             | How to write (and clean up) code comments                                                      | All        |
| [`pr-description`](skills/pr-description/SKILL.md) | Fills the repo's PR template from the branch and applies it to the PR                          | All        |
| [`dev`](skills/dev/SKILL.md)                       | Command reference: local stack, tests, Prisma, pre-PR checks (**template**)                    | All        |
| [`test`](skills/test/SKILL.md)                     | Where tests go, how they run, real users and tokens (**template**)                             | All        |
| [`routes`](skills/routes/SKILL.md)                 | Express route layout: folders mirror the URL, file roles, `:param` folders, registration order | Services   |
| [`backend`](skills/backend/SKILL.md)               | Service patterns: validation, errors, auth, db layer, Prisma, migrations, env, logging         | Services   |
| [`openapi`](skills/openapi/SKILL.md)               | The multi-file OpenAPI 3.1 spec, linted and bundled                                            | Services   |
| [`outbox`](skills/outbox/SKILL.md)                 | Audit entries and webhook events through Tereo's outbox, in the mutation's transaction         | Services   |
| [`new-feature`](skills/new-feature/SKILL.md)       | End-to-end checklist for a feature, declaration to version plan                                | Services   |
| [`ui`](skills/ui/SKILL.md)                         | Bulletproof React layout, feature boundaries, `@kosmeo-ui/react`, `@tereo-io/react` sign-in    | UIs        |

A repo may add skills of its own; give them names that don't collide with the ones above.

### Adopting a skill

1. Copy the folder into the repo: `skills/<name>/` → `.claude/skills/<name>/`, `examples.md` included.
2. Fill in the placeholders:
   - `<service>`, `<schema>`, `<ui>`, `<package>`, `<project>`, `<port>` and the like — in the
     frontmatter (`description`, `paths`) as well as the body. `paths` globs with a placeholder match
     nothing until filled.
   - Every `<!-- project: … -->` comment: replace the comment with the repo's content, or delete it
     when it doesn't apply.
   - `dev` and `test` are templates: their header comment says what to fill and what may be dropped;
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
- **Changing a standard**: open a PR here. A standard changes here first; repositories follow.
- **A repository that falls short**: each existing repository has an issue listing its gaps.

## Current state

- Sections 1–10 written.
- Shared skills: `comments`, `pr-description`, `dev` and `test` (templates), `routes`, `backend`,
  `openapi`, `outbox`, `new-feature`, `ui`.
- Not yet: a repository template to start new projects from, and a check that compares a
  repository's skills with the copies here.
- Every existing repository has open gaps, tracked in an issue in that repository.

## License

Apache-2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
