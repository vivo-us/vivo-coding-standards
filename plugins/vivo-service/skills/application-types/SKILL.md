---
name: application-types
description: "Application types: Section 12. Whether this service is Type I (a user-built application: one pod, uba-<name>, lighter rules) or Type II, what a Type I application still builds and what it skips, credentials and shared data, merging, vivo-standards.json, and promoting Type I to Type II. Use at the start of any work in a service, when deciding whether a rule applies, when adding an outside system, or when promoting an application."
---

# Application Types

The rules are standards section 12. Every service is **Type I** or **Type II**; read `type` in
`vivo-standards.json` at the repository root before you start, because it decides which rules apply.

## What the Type Means

|         | Type I                                                                       | Type II       |
| ------- | ---------------------------------------------------------------------------- | ------------- |
| Who     | A user-built application (UBA), built by its requester with Claude in CodeHQ | The dev team  |
| Runs as | One pod, `ROLE=all`                                                          | Several pods  |
| Rules   | Sections 1–11 except 12.4, plus 12.5                                         | Sections 1–11 |

## Type I: What You Still Build

Almost everything. Type I keeps every rule that is hard to add to a finished application:

- The service layout, entry files and route layout (5.1–5.3); Postgres through `utils/db/`, a schema
  per area, migrations (5.4–5.5); actors and archiving (5.6); Tereo auth and permissions on every
  route (5.7); audit entries through the outbox (5.8).
- Redis, idempotency on `POST`, ETags and `If-Match`, jobs safe on several workers, retention and
  partitioning for tables that grow without bound (5.13–5.16).
- The OpenAPI spec (5.10), integration tests (5.11), per-area docs, `configuration.md` and
  `errors.md` (5.17).
- The Docker image and Helm chart (5.12), version plans and released images (section 7), CI
  (section 8).

The service template generates all of this; follow it and the skill for each section.

## Type I: What You Skip (12.4)

- **The SDK isn't published.** It stays as a private workspace package so the server and UI share
  its types; there is no React or MCP package, no published-package checks (4.6) and no npm
  publishing. If another application needs to call this one, it has to become Type II.
- **A single-pod chart**: one Deployment, `ROLE=all`, one replica. No worker Deployment,
  PodDisruptionBudget or anti-affinity.
- **No end-to-end suite** (6.6). Component tests (6.7) are recommended.

## Type I: Extra Rules (12.5)

- **No credentials.** Never put an API key, password or token for an outside system in the
  application, its configuration or its database. Shared company data comes from **Zeteo,
  read-only**, with a key the dev team issues. Never write to another system's data. When a feature
  needs an integration with credentials, stop and tell the user: the dev team builds it.
- **Merging.** A PR merges once CI passes. The dev team approves changes to `**/package.json`,
  `vivo-standards.json`, `.github/`, `docker/` and `charts/`, so a new package, a version bump or a
  deployment change waits for them. Don't work around this (for example by vendoring a package's
  code instead of adding it).
- **Name.** The repository is `uba-<name>`; its packages keep the names standards 3.3 gives, so
  promotion renames only the repository.
- **CODEOWNERS** names `@vivo-us/developers` for the files above and has no `*` line.
- **Sign-in** is through the shared production Tereo.
- **Deployment.** The dev team reviews the application before its first deployment and deploys it.
  Later versions are released through version plans and the version-bump PR; the only release
  group is `core`, which versions the image and chart (`releases` skill).

## `vivo-standards.json` (12.3)

```json
{
  "type": "I",
  "standardsVersion": "1.0.0",
  "externalApis": [
    { "name": "Zeteo", "purpose": "Reads order lines, read-only" }
  ]
}
```

Add every new outside system the code calls or reads to `externalApis`, with what for, in the same
PR. `standardsVersion` changes only in an upgrade (`standards-upgrade` skill).

## When to Promote (12.2)

Tell the user the application should become Type II when:

- another application starts calling its API, consuming its events or reading its data;
- five minutes of downtime would stop someone's work;
- the dev team is taking it over.

The dev team decides and does the promotion; standards 12.6 lists the steps.

## DON'T

- Don't build the production Helm defaults (a separate worker Deployment, PodDisruptionBudgets,
  anti-affinity) or state Postgres and Redis availability, publish the SDK, or add an end-to-end
  suite in a Type I application. Shutdown, health, idempotency and job locking still apply
- Don't skip anything 12.4 doesn't list because the application is Type I
- Don't add a credential, or write to another system's data, from a Type I application
- Don't change `type` yourself; promotion is the dev team's decision

Related skills: `backend`, `releases`, `repository`, `standards-upgrade`.
