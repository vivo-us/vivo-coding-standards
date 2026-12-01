# 10. Security

Applies to: **every public repository**.

## 10.1 Reporting vulnerabilities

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

## 10.3 Code and dependency scanning

- **Dependabot alerts** are turned on.
- **CodeQL** code scanning runs on every PR and on `master` (GitHub's default setup is enough).
- Automated version-update PRs (Dependabot version updates, Renovate) are **not** required.

## 10.4 Data

See [Section 5.6](05-backend.md#56-actors-and-deletion): every mutation records its actor, and
users and organizations are archived, never deleted.
