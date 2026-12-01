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

| Skill                                                           | Required in                                                       |
| --------------------------------------------------------------- | ----------------------------------------------------------------- |
| `comments`, `pr-description`                                    | Every repository                                                  |
| `dev`, `test`                                                   | Every repository (templates; each repo fills in its own commands) |
| `routes`, `backend`, `openapi`, `outbox`, `new-feature`, `docs` | Services                                                          |
| `ui`                                                            | Repositories with a UI                                            |

A repository may add skills of its own. If a repo's change to a shared skill would help everyone,
change it here first, then copy it back.
