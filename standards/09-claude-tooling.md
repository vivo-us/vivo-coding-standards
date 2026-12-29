# 9. Claude and agent tooling

Applies to: **every repository**.

## 9.1 CLAUDE.md

Every repository has a `CLAUDE.md` at the root with these sections, in this order:

1. **Project overview**: what the product is, its packages and ports, and how it relates to the
   other VIVO products. Point to the README's _Current state_.
2. **Layout**: a table of the main package's folders and what each holds.
3. **Key conventions**: the rules an agent must follow in this repository: links to
   these standards plus anything specific to the repo.
4. **Local development**: the exact commands to install, start dependencies, migrate, run and
   test.
5. **What not to do**: the mistakes this repository has seen.

The templates' `CLAUDE.md` files ([service](../templates/service/CLAUDE.md), [library](../templates/library/CLAUDE.md)) are the model.

## 9.2 Skills

Skills live in `.claude/skills/<name>/SKILL.md`. The **canonical copies are in this repository**,
under [`skills/`](../skills/) (see the [README's Skills section](../README.md#skills)). A repository copies the skills that apply to it, fills in
the marked project-specific parts, and keeps the rest identical, so a diff against this repository
shows any drift.

| Skill                                                                                                  | Required in                                                       |
| ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------- |
| `comments`, `code-style`, `pr-description`, `repository`, `licensing`, `security`, `standards-upgrade` | Every repository                                                  |
| `dev`, `test`, `ci`                                                                                    | Every repository (templates; each repo fills in its own commands) |
| `published-packages`                                                                                   | Repositories that publish to npm (4.6)                            |
| `releases`                                                                                             | Repositories that publish (section 7)                             |
| `routes`, `backend`, `openapi`, `outbox`, `new-feature`, `docs`, `service-test`, `application-types`   | Services                                                          |
| `ui`, `ui-test`                                                                                        | Repositories with a UI                                            |

Each skill covers one section of these standards, and its description starts with that section
(`Front end: Section 6.`), so an agent can tell which rules it carries. `new-feature` is the one
exception: a checklist across sections 5, 6 and 7 that points to the skill for each step.

A repository may add skills of its own. If a repo's change to a shared skill would help everyone,
change it here first, then copy it back.
