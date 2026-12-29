# 10. Security

Applies to: **every repository**, except where a rule is marked open source only. The
[`security`](https://github.com/vivo-us/vivo-coding-standards/blob/v1.0.0/plugins/vivo-standards/skills/security/SKILL.md) skill carries the detail.

## 10.1 Reporting vulnerabilities _(open source only; see [11](11-closed-source.md))_

- **Private vulnerability reporting** is turned on in every repository's security settings.
- `SECURITY.md` tells reporters to use it ("Report a vulnerability" on the Security tab), and
  **never** to open a public issue.
- `SECURITY.md` also lists the supported versions (normally the latest minor of each released
  group) and how fast reports are acknowledged.
- Fixes are prepared in a **draft security advisory** and its private fork, never in a public
  branch, issue or PR, until the advisory is published.

## 10.2 Secrets

- Secrets are never committed. `.env` files are gitignored; `.env.example` lists every variable
  with no real values.
- Configuration that needs a secret refers to it **by environment-variable name** (as Tereo's
  provisioning documents do), never by value.
- **Secret scanning** and **push protection** are turned on in every repository.

## 10.3 Code and dependency scanning _(open source only; see [11](11-closed-source.md))_

- **Dependabot alerts** are turned on.
- **CodeQL** code scanning runs on every PR and on `master` (GitHub's default setup is enough).
- Automated version-update PRs (Dependabot version updates, Renovate) are **not** required.

## 10.4 Data

See [Section 5.6](https://github.com/vivo-us/vivo-coding-standards/blob/v1.0.0/standards/05-backend.md#56-actors-and-deletion): every mutation records its actor, and
users and organizations are archived, never deleted.
