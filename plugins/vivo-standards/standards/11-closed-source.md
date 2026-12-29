# 11. Closed-source repositories

Applies to: **every private repository** that follows these standards. Everything in sections 1–10
applies, except the rules marked _open source only_, which this section replaces. Generate a
closed-source repository with `node scripts/new-repo.ts --private …`.

## 11.1 License

- No open-source license. `LICENSE` states that the code is proprietary to VIVO and may not be
  used, copied or distributed without permission.
- Every `package.json` has `"license": "UNLICENSED"`.
- `NOTICE` keeps its third-party credits (bundled software, copied-in code); its first lines say
  the code is proprietary instead of naming Apache-2.0.
- The third-party license allowlist ([1.3](01-licensing.md#13-third-party-code)) applies
  unchanged, so code can be opened later without replacing dependencies.
- No outside contributions, so `CONTRIBUTING.md` has no contribution-license line.

## 11.2 Packages

- Private packages are published to **GitHub Packages**, whose npm registry requires the
  organization's scope: `@vivo-us/<name>-sdk`, `@vivo-us/<name>-core` (in place of
  [3.2](03-naming-and-packages.md#32-npm-scopes-open-source-only-see-11)'s `@<name>-io`).
- `publishConfig.registry` is `https://npm.pkg.github.com`. Consumers add
  `@vivo-us:registry=https://npm.pkg.github.com` to their `.npmrc`, with a token that can read
  packages.
- `publish.yml` publishes with the workflow's `GITHUB_TOKEN` (`packages: write`) and without
  provenance, which npm offers only for public repositories
  (in place of [7.5](07-releases.md#75-npm-publishing-open-source-only-see-11)). The templates' `publish.yml` handles both
  cases from the repository's visibility.
- Images go to `ghcr.io/vivo-us/<name>` as in [7.4](07-releases.md#74-image-and-chart-version);
  a private repository's images are private, so clusters pull them with credentials.

## 11.3 Security

- Vulnerabilities are reported internally, to the repository's maintainers, and tracked as issues
  labelled `bug` (GitHub offers private vulnerability reporting and security advisories only on
  public repositories). `SECURITY.md` says so (in place of
  [10.1](10-security.md#101-reporting-vulnerabilities-open-source-only-see-11)).
- Secret scanning, push protection and CodeQL need GitHub Advanced Security on private
  repositories. Where the organization has it, they are turned on as in
  [10.3](10-security.md#103-code-and-dependency-scanning-open-source-only-see-11). Dependabot alerts are free and always on.

## 11.4 Repository

- The About box and topics ([2.6](02-repository.md#26-about-box-open-source-only-see-11)) are optional.
- The README keeps its outline ([2.2](02-repository.md#22-readme-outline)); its License section
  says the code is proprietary.
