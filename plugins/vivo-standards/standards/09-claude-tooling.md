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
   test, with the ports they use. The shared skills (9.2) point here for them.
5. **What not to do**: the mistakes this repository has seen.

The templates' `CLAUDE.md` files ([service](https://github.com/vivo-us/vivo-coding-standards/blob/v1.0.0/templates/service/CLAUDE.md), [library](https://github.com/vivo-us/vivo-coding-standards/blob/v1.0.0/templates/library/CLAUDE.md)) are the model.

## 9.2 Skills

The shared skills are published as **Claude Code plugins** from this repository's marketplace,
`vivo` ([`.claude-plugin/marketplace.json`](https://github.com/vivo-us/vivo-coding-standards/blob/v1.0.0/.claude-plugin/marketplace.json)). A repository doesn't copy
them; it enables the plugins that apply to it, and every developer and CodeHQ machine gets the
latest released version automatically.

| Plugin           | Skills                                                                                                                                                        | Enabled in             |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| `vivo-standards` | `licensing`, `repository`, `pr-description`, `comments`, `code-style`, `dev`, `test`, `published-packages`, `releases`, `ci`, `security`, `standards-upgrade` | Every repository       |
| `vivo-service`   | `backend`, `routes`, `openapi`, `outbox`, `docs`, `service-test`, `new-feature`, `application-types`                                                          | Services               |
| `vivo-ui`        | `ui`, `ui-test`                                                                                                                                               | Repositories with a UI |

- **In the repository.** `.claude/settings.json` names the marketplace, with auto-update on, and
  enables the plugins:

  ```json
  {
    "extraKnownMarketplaces": {
      "vivo": {
        "source": {
          "source": "github",
          "repo": "vivo-us/vivo-coding-standards"
        },
        "autoUpdate": true
      }
    },
    "enabledPlugins": { "vivo-standards@vivo": true, "vivo-service@vivo": true }
  }
  ```

- **On each machine.** Enabling a plugin in a repository doesn't install it. Each developer installs
  the plugins once, for every repository (`/plugin install vivo-standards@vivo`, and the others they
  work with); setting up a CodeHQ machine installs all three.
- **Versions.** The plugins carry the standards version and update when it changes. A repository
  can follow an older version: the `vivo-standards` plugin's session hook compares the plugins'
  version with `standardsVersion` in `vivo-standards.json` (12.3) and gives Claude the changelog
  entries released since, which don't apply to the repository until it upgrades.
- **Repository facts.** The skills are the same in every repository. What is specific to one (its
  packages, ports, commands, areas) is in its `CLAUDE.md` (9.1) and in the files the skills name
  (`package.json`, `nx.json`, `.github/workflows/ci.yml`).
- Each skill covers one section of these standards, and its description starts with that section
  (`Front end: Section 6.`), so an agent can tell which rules it carries. `new-feature` is the one
  exception: a checklist across sections 5, 6 and 7 that points to the skill for each step.

### Auditor agents

Each plugin also has an agent that audits a repository, or the changes on a branch, against the
sections it covers and reports what falls short without changing anything:

| Agent                              | Sections     |
| ---------------------------------- | ------------ |
| `vivo-standards:standards-auditor` | 1–4 and 7–11 |
| `vivo-service:service-auditor`     | 5 and 12     |
| `vivo-ui:ui-auditor`               | 6            |

Each plugin carries a copy of its sections and of the changelog at its version, so the auditors
need nothing from outside the repository. They skip the changes released after the repository's
`standardsVersion`, and list what they couldn't check from the files (GitHub settings, secrets).
Ask Claude to audit against the standards; it runs the enabled auditors in parallel and merges their
reports.

A repository may add skills of its own in `.claude/skills/`, with names that don't collide with the
shared ones. A change to a shared skill is made here, and reaches every repository with the next
release.
