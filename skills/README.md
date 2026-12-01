# Skills

The canonical Claude Code skills for Vivo's repositories. Every repo carries the skills that apply to
it under `.claude/skills/<name>/`, copied from here and adapted only where the copy marks a
project-specific part. Keeping the rest identical means a diff between a repo's copy and this folder
shows real drift, not rewording.

## Which repos carry which skill

| Skill                                                                  | What it covers                                                                                 | Carried by      |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | --------------- |
| [`comments`](comments/SKILL.md)                                        | How to write (and clean up) code comments                                                      | All repos       |
| [`pr-description`](pr-description/SKILL.md)                            | Fills the repo's PR template from the branch and applies it to the PR                          | All repos       |
| [`dev`](dev/SKILL.md)                                                  | Command reference: local stack, tests, Prisma, pre-PR checks — **template**                    | All repos       |
| [`test`](test/SKILL.md)                                                | Where tests go, how they run, real users and tokens — **template**                             | All repos       |
| [`routes`](routes/SKILL.md)                                            | Express route layout: folders mirror the URL, file roles, `:param` folders, registration order | Services        |
| [`backend`](backend/SKILL.md) (+ [`examples.md`](backend/examples.md)) | Service patterns: validation, errors, auth, db layer, Prisma, migrations, env, logging         | Services        |
| [`openapi`](openapi/SKILL.md)                                          | The multi-file OpenAPI 3.1 spec, linted and bundled                                            | Services        |
| [`outbox`](outbox/SKILL.md)                                            | Audit entries and webhook events through tereo's outbox, in the mutation's transaction         | Services        |
| [`new-feature`](new-feature/SKILL.md)                                  | End-to-end checklist for a feature, declaration to version plan                                | Services        |
| [`ui`](ui/SKILL.md)                                                    | Bulletproof React layout, feature boundaries, `@kosmeo-ui/react`, `@tereo-io/react` sign-in    | Repos with a UI |

Services today: tereo, homileo, zeteo. Repos with a UI: tereo, zeteo, kosmeo-ui (its demo app). A
repo may add skills of its own (a library's internals, writing a plugin); give them names that don't
collide with the ones above.

## Adopting a skill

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
4. Re-sync when this folder changes: diff the repo's copy against it and take every change outside the
   project blocks.

Checking a repo for drift:

```sh
diff -r <standards>/skills/routes <repo>/.claude/skills/routes
```

Everything the diff shows should be inside a project block or a filled placeholder.

## Conventions in these files

- Code, paths, identifiers and anything in angle brackets are in backticks.
- Each `SKILL.md` stays under about 300 lines; longer examples go in `examples.md` next to it.
- A skill states the rule and the reason in a line, not the history of how the rule came about.
