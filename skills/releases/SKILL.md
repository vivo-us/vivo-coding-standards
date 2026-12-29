---
name: releases
description: "Releases: Section 7. Version plans, which bump a change needs, release groups, image and chart tags, npm publishing and depending only on released artifacts. Use when a change touches a released package, when writing or checking a version plan, when version-plan-check fails, or when adding a dependency on another VIVO product."
---

# Releases

The rules are standards section 7 (and 11.2 for closed-source repositories); this skill is how to
follow them on every PR. Nothing is ever published by hand.

## Version Plans (7.1)

A PR that changes a released package includes a version plan.

```sh
npm run version-plan        # nx release plan: asks for the bump and a message
```

It writes a file under `.nx/version-plans/`. Commit it with the change:

```markdown
---
core: minor
---

Add per-organization websocket rooms.
```

- The front matter names each release group (or, in a library, each package) and its bump. The
  body becomes the changelog entry: write it for the package's users, saying what changed for them.
- One plan may cover several groups; a PR may carry several plans.
- The `version-plan-check` workflow fails a PR that changes a released package without a plan.
  Changes to tests and Markdown are ignored (`release.versionPlans` in `nx.json`).
- When the PR merges, CI opens a `chore(release): bump versions` PR with the new versions and
  changelogs. Merging that PR publishes.

<!-- project: which packages need a plan here (a library: each published package; a service: the
`core` group, the server and UI, which versions the image and chart, and each published package). -->

## Which Bump (7.2)

| Change                     | Bump    |
| -------------------------- | ------- |
| Breaking, for any consumer | `major` |
| A new feature              | `minor` |
| A fix                      | `patch` |

- A breaking change is always `major`, **before 1.0 as well**. Before 1.0, Nx turns it into a minor
  bump (0.4 → 0.5); after 1.0 it becomes a real major, without anyone changing habits.
- A breaking change also marks the PR title with `!` (`feat(sdk)!: …`, standards 2.4).
- Breaking means a consumer has to change something: a removed or renamed export, endpoint, field
  or environment variable, a narrowed type, a changed default, a raised minimum Node version.

## Release Groups (7.3)

| Repository | Groups                                                                                                |
| ---------- | ----------------------------------------------------------------------------------------------------- |
| Service    | Fixed groups: `core` (the server and its UI, one image), `sdk`, and `react` and `mcp` when they exist |
| Library    | Independent: each package has its own version                                                         |

Every service group is `fixed`, even one with a single project.

## Images and Charts (7.4)

A service's image and Helm chart are both tagged with the `core` group's version:

- Images: `ghcr.io/vivo-us/<name>`, tagged `<version>`, `<major>.<minor>` and `latest`, for amd64
  and arm64.
- Charts: `oci://ghcr.io/vivo-us/charts/<name>`.

## Publishing (7.5, 11.2)

`publish.yml` publishes on merge of the release PR and handles both cases from the repository's
visibility.

|            | Open source                                   | Closed source                                     |
| ---------- | --------------------------------------------- | ------------------------------------------------- |
| Registry   | npm, under the product's scope (`@<name>-io`) | GitHub Packages, under `@vivo-us`                 |
| Auth       | npm trusted publishing (OIDC); no `NPM_TOKEN` | The workflow's `GITHUB_TOKEN` (`packages: write`) |
| Provenance | Yes (`--provenance`)                          | No (npm offers it only for public repositories)   |

A new open-source package needs its trusted publisher configured on npmjs.com before its first
automated release.

## Released Artifacts Only (7.6)

Depend on another VIVO product only through its **released** images and npm packages.

- Never build from another repository's checkout.
- Never link a workspace across repositories (`npm link`, `file:` paths to another repo).
- Never commit vendored tarballs.

If you need an unreleased change from another product, get it released there first.

## Type I

A Type I application (standards 12) releases like any service, with one group, `core`, whose version
tags its image and chart. It publishes no npm packages. The dev team reviews its version-bump PR
(12.5).

## DO

- Add a version plan in the same PR as the change
- Plan every breaking change as `major`, before 1.0 too, and mark the title with `!`

## DON'T

- Don't publish, tag or bump versions by hand
- Don't depend on another repository's source or an unreleased build

Related skills: `pr-description`, `ci`, `published-packages`.
