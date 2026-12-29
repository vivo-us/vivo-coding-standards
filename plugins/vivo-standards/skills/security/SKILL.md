---
name: security
description: "Security: Section 10. Reporting and fixing vulnerabilities, keeping secrets out of the repository, and code and dependency scanning, in open- and closed-source repositories. Use when handling a reported or discovered vulnerability, adding configuration that needs a secret, touching .env files, or changing SECURITY.md or scanning settings."
---

# Security

The rules are standards section 10 (and 11.3 for closed-source repositories). How a service stores
secrets and guards outbound requests is in the `backend` skill (5.16).

## Secrets (10.2)

- **Never commit a secret.** `.env` files are gitignored. `.env.example` lists every variable with
  no real value.
- Configuration that needs a secret refers to it **by environment-variable name** (as Tereo's
  provisioning documents do), never by value.
- Secret scanning and push protection are on in every repository (closed source: where the
  organization has GitHub Advanced Security, 11.3). If push protection blocks a push, remove the
  secret from the commit; we recommend never bypassing the block.
- If you find a secret already committed, stop and tell the user: removing it from the code doesn't
  remove it from history.

## Vulnerabilities (10.1, 11.3)

Where a vulnerability goes depends on the repository's visibility:

|               | Open source                                                                    | Closed source                                     |
| ------------- | ------------------------------------------------------------------------------ | ------------------------------------------------- |
| Reporters use | Private vulnerability reporting ("Report a vulnerability" on the Security tab) | The repository's maintainers, directly            |
| Tracked in    | A **draft security advisory**                                                  | An issue labelled `bug`                           |
| Fixed in      | The advisory's private fork                                                    | A normal branch and PR (11.3 doesn't restrict it) |
| Never         | A public issue, branch or PR before the advisory is published                  |                                                   |

- `SECURITY.md` says which applies, lists the supported versions (normally the latest minor of each
  released group), and how fast reports are acknowledged.
- When you find an unfixed vulnerability in an open-source repository, don't describe it in a public
  issue, PR, commit message or branch name.

## Scanning (10.3, 11.3)

- **Dependabot alerts** are always on.
- **CodeQL** runs on every PR and on `master` (GitHub's default setup is enough).
- In a closed-source repository, secret scanning, push protection and CodeQL need GitHub Advanced
  Security; they are on wherever the organization has it.
- Automated version-update PRs (Dependabot version updates, Renovate) are not required.

## Node.js Security Releases (4.4)

When a Node.js security release fixes a vulnerability in the version the repository pins, move to
that release in a PR of its own as soon as possible: services' `engines.node`, `.nvmrc` and the
Docker base images. Don't wait for the standards to release it or for a standards upgrade.

## Data (10.4)

Every mutation records its actor, and users and organizations are archived, never deleted
(standards 5.6, `backend` skill).

## DO

- Add every new variable to `.env.example`, with no real value
- Keep an open-source vulnerability private until its advisory is published

## DON'T

- Don't commit `.env`, keys, tokens or credentials, even in tests or examples
- Don't bypass push protection
- Don't open a public issue or PR about an unfixed vulnerability in an open-source repository

Related skills: `backend`, `repository`, `licensing`.
