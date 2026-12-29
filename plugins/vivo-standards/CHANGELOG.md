# 1.0.0 (2026-12-29)

### ⚠️  Breaking Changes

- The first versioned release of the standards. From here on, every change is released with a version
  number and an entry in this changelog.

  - **Node.js 26.15.1 (4.4).** Services pin `engines.node` to `^26.15.1` and every repository's
    `.nvmrc` is `26.15.1`, for CVE-2026-143945 in the `JSON.parse` of Node.js 26 up to 26.15.0.
    From now on, a Node.js security release that fixes the pinned version is taken straight away,
    in its own PR, without waiting for a standards upgrade (4.4).
  - **Required files (2.1).** Every repository also has `vivo-standards.json` (12.3) and
    `.claude/settings.json` (9.2).
  - **Tests for every package (4.8, new).** Vitest, `src/tests/` mirroring `src/`, file names and
    how tests are written now apply to every repository, not only services. 5.11 now says services
    follow 4.8 and add the `int` project and `tests/conventions/`.
  - **PR size (2.4).** Once any package in a repository is at 1.0.0 or later, a PR changes at most
    5,000 lines, and under 2,000 where possible, not counting generated files. A maintainer may go
    over with the `large-pr` label and a reason in the description; an AI agent needs the developer's
    explicit approval. `labels.yml` enforces it. Below 1.0.0, PRs may be any size.
  - **New back-end rules.** Nothing in `src/` but `env.ts` reads `process.env`, apart from `telemetry/`, which loads before it (5.1). Request body schemas are
    strict, `z.strictObject`, so an unknown field is a `400` (5.3). A row other rows or audit entries
    refer to is archived (`archivedAt`), not deleted, and changing it is refused with
    `409 resource_archived` (5.6). The caller's organization comes from the verified token, never a
    header, query parameter or body (5.7).
  - **Bulletproof React (6.1).** 6.1 now lists everything VIVO takes from Bulletproof React and
    where it differs, so it needs no outside reading: `types/`, `assets/` and `public/` join the
    layout, server state lives in react-query and the rest in React state (no store library is
    allowed, which is new), and file names, `index.ts` barrels and API mocking follow VIVO's rules.
    `testing/` is shared code under the 6.2 boundaries, which ESLint enforces with
    `eslint-plugin-import-x` only (`eslint-plugin-import` is no longer allowed).
  - **UI libraries and sockets (6.3, 6.5).** Routing is `react-router` v8 (was v7). The one socket
    per tab is the one to the UI's own service; `@tereo-io/react`'s socket to Tereo doesn't count.
  - **UI checks (6.4, 6.7).** The reserved-prefix check is a unit test in the UI (6.4). Every UI tests
    its components with Vitest and Testing Library, replacing only `@tereo-io/react` and
    `socket.io-client` with stand-ins in `src/testing/` (6.7, new).
  - **CI (8.1).** The type-check step is `npm run check`, which also type-checks `scripts/`.
  - **Application types (section 12, new).** Type I applications (user-built, one pod, `uba-<name>`)
    follow sections 1–11 except what 12.4 lists, and merge on a passing CI run except for the files
    12.5 gives the dev team; Type II is everything else. 3.3 (the SDK is a private package), 5.13
    (one pod, without the production chart defaults or the Databases statement), 6.6, 6.7 and 7.3
    (only the `core` group) say how each applies to Type I. Every repository records its type and
    standards version in `vivo-standards.json` (12.3). `node scripts/new-repo.ts --kind service
    --type 1` generates a Type I application, whose chart runs one pod (`singlePod: true`; Type II
    charts keep `false`).
  - **Skills as plugins (9.2).** The shared skills are no longer copied into repositories: they are
    three Claude Code plugins from this repository's `vivo` marketplace (`vivo-standards`,
    `vivo-service`, `vivo-ui`), enabled in each repository's `.claude/settings.json` and updated with
    every release; their version is the standards version. A session hook lists the changes released
    since the repository's `standardsVersion`, which don't apply to it until it upgrades. Each plugin
    also has an auditor agent for its sections (`standards-auditor`, `service-auditor`,
    `ui-auditor`), which reports what a repository or branch falls short of without changing it, and
    carries a copy of its sections and the changelog. 9.1 now
    requires `CLAUDE.md`'s _Local development_ to give the ports the commands use.
  - **One skill per section.** Each skill covers one section and its description starts with it
    (`Front end: Section 6.`). New skills: `licensing`, `repository`, `code-style`,
    `published-packages`, `releases`, `ci`, `security`, `service-test`, `ui-test`,
    `standards-upgrade` and `application-types`. `test` now covers 4.8 only; `dev` no longer lists
    the pre-PR checks (`ci`) or version plans (`releases`).

  **Upgrade:**

  1. Set `engines.node` to `^26.15.1` (services), `.nvmrc` to `26.15.1`, and Docker base images to
     `node:26.15.1-alpine` or later.
  2. Delete the copies of the shared skills in `.claude/skills/`, commit a `.claude/settings.json`
     that enables the VIVO plugins (standards 9.2), and install them (`/plugin install
     vivo-standards@vivo`, and `vivo-service` and `vivo-ui` as they apply). Move anything the old
     copies' project blocks said that `CLAUDE.md` doesn't into `CLAUDE.md`, with the ports (9.1).
  3. Add `vivo-standards.json` with `"type": "II"` (or `"library"`), `"standardsVersion": "1.0.0"` and
     the outside systems the code calls (12.3).
  4. Services: read configuration in `src/` only through `env.ts`, apart from `telemetry/` (5.1), make request body schemas
     `z.strictObject` (5.3), archive rather than delete rows others refer to (5.6), and take the
     organization only from the token (5.7).
  5. UIs: move to `react-router` v8 (6.3); add component tests where there are none, with the Tereo and socket stand-ins in
     `src/testing/` (6.7); move any state kept in a store library (Redux, Zustand, Jotai) into
     react-query or React state (6.1); add `testing` and `types` to the ESLint boundary zone for shared
     code, and take `no-restricted-paths` from `eslint-plugin-import-x`, replacing
     `eslint-plugin-import` and its `import/` rule prefix (6.2). Component files were already PascalCase under the code style; rename any that aren't.
  6. Run the type check as `npm run check` in CI (8.1).
  7. Rename the job in `.github/workflows/version-plan-check.yml` to `version-plan-check`, the name
     the `master` ruleset requires.
  8. Copy the new `labels.yml` from the standards repository: it adds the PR size check (2.4).