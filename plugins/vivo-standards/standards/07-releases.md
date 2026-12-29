# 7. Releases

Applies to: **every repository that publishes** an npm package or a container image. The
[`releases`](https://github.com/vivo-us/vivo-coding-standards/blob/v1.0.0/plugins/vivo-standards/skills/releases/SKILL.md) skill carries the detail.

## 7.1 Version plans

- Versions are managed with **Nx release version plans**. A PR that changes a released package
  includes a plan: `npm run version-plan`, then commit the file in `.nx/version-plans/`.
- The `version-plan-check` workflow fails a PR that changes a package without a plan.
- When a PR with plans merges, CI opens a `chore(release): bump versions` PR with the new versions
  and changelogs. Merging that PR publishes the release.

## 7.2 Breaking changes are `major`

A breaking change is always planned as **`major`**, before 1.0 as well. Before 1.0, Nx turns it
into a minor bump (0.4 → 0.5); after 1.0 it becomes a real major, without anyone changing habits.
Features are `minor` and fixes are `patch`.

## 7.3 Release groups

| Repository kind | Groups                                                                                                                                                                                                            |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Service         | **Fixed groups**: `core` (the server and its UI, one version because they ship as one image), `sdk`, and one each for `react` and `mcp` when they exist. Every group is `fixed`, including those with one project |
| Library         | **Independent**: each package has its own version                                                                                                                                                                 |

A Type I application has one group, `core` ([12.4](https://github.com/vivo-us/vivo-coding-standards/blob/v1.0.0/standards/12-application-types.md#124-what-type-i-doesnt-require)).

## 7.4 Image and chart version

A service's container image and its Helm chart are both tagged with the **`core` group's version**.

- Images go to `ghcr.io/vivo-us/<name>`, tagged `<version>`, `<major>.<minor>` and `latest`, for
  amd64 and arm64.
- Charts go to `oci://ghcr.io/vivo-us/charts/<name>`.

## 7.5 npm publishing _(open source only; see [11](11-closed-source.md))_

- Packages publish from GitHub Actions with **npm trusted publishing** (OIDC, `id-token: write`),
  with no stored `NPM_TOKEN`.
- Packages publish **with provenance** (`--provenance`).
- Configure the trusted publisher on npmjs.com for each package before its first automated release.

## 7.6 Released artifacts only

Projects that depend on another VIVO product use its **released** images and npm packages. Never
build from another repository's checkout, link a workspace across repositories, or commit
vendored tarballs.
