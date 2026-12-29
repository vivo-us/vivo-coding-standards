# 12. Application types

Applies to: **every service repository**. Libraries have no type and follow sections 1–11. The
[`application-types`](https://github.com/vivo-us/vivo-coding-standards/blob/master/plugins/vivo-service/skills/application-types/SKILL.md) skill carries the detail.

## 12.1 Type I and Type II

|               | Type I                                                                                                           | Type II                                                    |
| ------------- | ---------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| What          | A user-built application (UBA): a tool for one team, built by someone outside the dev team with Claude in CodeHQ | The dev team's applications, and anything others depend on |
| Runs as       | One pod (`ROLE=all`) on the Kubernetes cluster                                                                   | Several pods (5.13)                                        |
| Signs in with | The shared production Tereo                                                                                      | Tereo                                                      |
| Follows       | Sections 1–11, except what 12.4 lists, plus 12.5                                                                 | Sections 1–11 in full                                      |
| Supported by  | A named dev team contact; a fix may take a day or more                                                           | The dev team                                               |

Type I keeps the layout, code rules, tests and docs of Type II, and gives up only what is cheap to add
later. Promoting an application (12.6) is mostly deployment and configuration work, not a rewrite.

## 12.2 When Type I becomes Type II

A Type I application is promoted (12.6) when any of these becomes true:

- Another application depends on it: calls its API, consumes its events or reads its data.
- Five minutes of downtime would stop work, for its own team or anyone else.
- The dev team takes it over.

Its requester, their manager or the dev team can raise it; the dev team decides.

## 12.3 The project file

Every repository, services and libraries, has `vivo-standards.json` at the root:

```json
{
  "type": "I",
  "standardsVersion": "1.0.0",
  "externalApis": [
    { "name": "Zeteo", "purpose": "Reads order lines, read-only" },
    { "name": "Tereo", "purpose": "Sign-in, permissions, audit entries" }
  ]
}
```

- `type` is `"I"` or `"II"` for a service, `"library"` for a library.
- `standardsVersion` is the version of these standards the repository follows. It changes in the PR
  that upgrades the repository.
- `externalApis` lists every system outside the repository that the code calls or reads, with what
  for; an empty array when there are none.
- The generator writes the file; whoever changes what it describes updates it in the same PR.

## 12.4 What Type I doesn't require

A Type I application follows sections 1–11 except:

| Rule                                                       | For Type I                                                                                                                                                                                                                                                                                          |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 3.3: `@<name>-io/sdk`, `-react` and `-mcp` packages        | The SDK stays, as a **private** workspace package that the server and UI share types through; it isn't published and has no release group. No `-react` or `-mcp` package. An application others depend on is Type II (12.2). So 4.6 and 7.5 don't apply, and the only release group (7.3) is `core` |
| 5.13: _Helm chart defaults for production_ and _Databases_ | The chart runs one Deployment with `ROLE=all` and one replica, with probes and resource requests and limits; no separate worker Deployment, PodDisruptionBudget or anti-affinity, and no stated Postgres or Redis availability                                                                      |
| 6.6: End-to-end tests                                      | Not required                                                                                                                                                                                                                                                                                        |
| 6.7: Component tests                                       | Recommended, not required                                                                                                                                                                                                                                                                           |

Everything else applies unchanged, including releases and image publishing (section 7), the Helm
chart (5.12), Redis, idempotency, ETags, jobs that are safe on several workers, retention and
partitioning, OpenAPI, integration tests and per-area docs. Each of these is far more work to add
to a finished application than to build in from the start.

## 12.5 Type I rules

- **Name.** The repository is `uba-<name>`, lowercase. Its packages keep the names 3.3 gives, so
  promotion renames only the repository.
- **Credentials and shared data.** A Type I application holds no credential for an outside system.
  It reads shared company data through Zeteo, read-only, with a key the dev team issues for the
  tables it needs, and never writes to another system's data. An integration that needs credentials
  is built by the dev team (5.9). The application reads and writes its own database as usual.
- **Merging** (in place of 2.3's code-owner approval and 2.5). A PR merges once CI passes.
  `.github/CODEOWNERS` names the dev team for `**/package.json`, `vivo-standards.json`, `.github/`,
  `docker/` and `charts/`, with no `*` line, so the ruleset's code-owner rule asks for the dev team's
  approval only when those files change: a new or upgraded package, the version-bump PR (which
  changes `package.json`), CI, or how the application is built and deployed.
- **Deployment.** The dev team reviews the application before its first deployment and deploys it.
  Later versions are released through version plans and the version-bump PR (section 7).

## 12.6 Promoting to Type II

1. Set `type` to `"II"` in `vivo-standards.json`, and rename the repository without `uba-`.
2. Replace the Type I CODEOWNERS with the maintainers for `*` (2.5); every merge then needs a code
   owner's approval (2.3).
3. Give the chart the production defaults of 5.13 (in the service template's chart, set
   `singlePod: false`): separate `api` and `worker` Deployments with their own replica counts, a
   PodDisruptionBudget for each, anti-affinity; and state in its README what it expects of Postgres
   and Redis.
4. Publish the SDK if other applications call the service: drop `"private": true`, give it its
   release group (3.3, 7.3), and check it as a published package (4.6).
5. With a UI: add the end-to-end suite (6.6) and the component tests still missing (6.7).
   The layout, auth, data model, API conventions, OpenAPI, tests and docs already meet Type II.
