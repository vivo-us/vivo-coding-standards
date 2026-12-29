---
name: standards-upgrade
description: "Claude tooling: Section 9. How the VIVO coding standards are versioned — what makes a change major, minor or patch — and how to upgrade a repository from one version to the next using the changelog's Upgrade notes. Use when upgrading a repository to a newer version of the standards, when the session's standards notice lists changes that don't apply yet, or when writing a version plan in the standards repository."
---

# Standards Versions and Upgrades

The VIVO coding standards are released with a version number, `<major>.<minor>.<patch>`, and a
changelog: `CHANGELOG.md` in the
[standards repository](https://github.com/vivo-us/vivo-coding-standards), with a `v<version>` tag
and GitHub release for each version. Each entry says what changed and, under **Upgrade**, exactly
what a repository has to do.

## Skills Newer Than the Repository

These skills come from the VIVO plugins, which always carry the latest release. A repository can
follow an older version: at the start of a session, the `vivo-standards` plugin compares
`standardsVersion` in `vivo-standards.json` (standards 12.3) with its own version and lists the
changelog entries released since. Those changes don't apply to the repository yet:

- Where a skill describes one of them, keep to what the repository does now, and don't adopt the
  change in passing.
- Everything else in the skills applies as written.
- One exception: a Node.js security release (standards 4.4) is taken straight away, whatever the
  repository's `standardsVersion`.
- Adopting the changes is an upgrade, below, done when the user asks for it.

## What Each Bump Means

| Bump      | When                                                                           | Examples                                                                                                                               |
| --------- | ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| **major** | Something **new to adopt or replace**: work a repository has never done before | A new section; a new required package or framework; replacing one (Prisma → another ORM); restructuring or removing a section or skill |
| **minor** | A change **inside what repositories already do**                               | A version bump (Node.js, including a new LTS major); a new or stricter rule in an existing section; a new skill for existing rules     |
| **patch** | Wording only: **nothing to do**                                                | Clarifications, typos, broken links, examples                                                                                          |

A minor can still need action (raising the Node.js version is a minor). Read the Upgrade line of
every entry, not just the majors. A patch's Upgrade line is always "None."

## Upgrading a Repository

1. **Find the range.** The version the repository follows now (`standardsVersion` in
   `vivo-standards.json`, standards 12.3), and the version to move to (normally the latest release).
2. **Read every entry in between**, oldest first, in `CHANGELOG.md` or the GitHub releases. Don't
   skip minors.
3. **Apply each Upgrade line** that applies to this kind of repository (service, library, UI, open
   or closed source). Where an entry names a section, read that section of the new version; the
   standard is the source of truth, the entry only points at it.
4. **Check the plugins.** The skills update themselves; enable in `.claude/settings.json` any VIVO
   plugin the repository now needs (standards 9.2).
5. **Do a major on its own** (recommended). A major is new work: give it its own PR, and plan it
   with the repository's maintainers before starting. Patches and minors can go in one PR.
6. **Set `standardsVersion`** in `vivo-standards.json` to the new version.
7. **Run the checks** (`ci` skill), and say in the PR description which standards version the
   repository now follows and which Upgrade lines were applied or don't apply.

If an Upgrade line doesn't fit the repository, don't improvise: record the gap in the repository's
standards issue (standards README, _A repository that falls short_) and tell the user.

## Writing a Version Plan in the Standards Repository

Every PR that changes a standard, a skill, a shared script or a template carries a version plan
(the `releases` skill has the mechanics):

An illustration (the version numbers are made up):

```markdown
---
vivo-coding-standards: minor
---

Services pin `engines.node` to `^28.2.0`; `.nvmrc` is `28.2.0` (4.4).

**Upgrade:** Set `engines.node`, `.nvmrc` and the Docker base images to Node.js 28.2.0, and fix
anything the new version breaks.
```

- Pick the bump from the table above. When a change could be read two ways, take the higher one.
- The text is the changelog entry: say what changed for a repository that follows the standards,
  with section numbers, not how the change was made.
- An agent in a repository on an older version reads this entry to know what doesn't apply there
  yet, so name each new or changed rule specifically: the section, what is now required or no longer
  required, and the skill that describes it.
- End with **Upgrade:** and the exact steps, or "None."
- A change to a standard also changes the skills that depend on it, in the same PR.

## DON'T

- Don't upgrade across a major as a side effect of other work
- Don't apply a rule from a release newer than the repository's `standardsVersion` outside an
  upgrade, except a Node.js security release (4.4)
- Don't release a change without a version plan, or with an Upgrade line that says less than the
  change requires

Related skills: `releases`, `ci`, `pr-description`.
