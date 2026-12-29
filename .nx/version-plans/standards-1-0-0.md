---
vivo-coding-standards: major
---

The first versioned release of the standards. From here on, every change is released with a version
number and an entry in this changelog.

- **Node.js 26.15.1.** Services pin `engines.node` to `^26.15.1` and every repository's `.nvmrc` is
  `26.15.1` (4.4), for CVE-2026-143945 in the `JSON.parse` of Node.js 26 up to 26.15.0.
- **Tests for every package (4.8, new).** Vitest, `src/tests/` mirroring `src/`, file names and
  how tests are written now apply to every repository, not only services. 5.11 lists what services
  add.
- **Component tests (6.7, new).** Every UI tests its components with Vitest and Testing Library.
- **Bulletproof React (6.1).** 6.1 now lists everything VIVO takes from Bulletproof React and
  where it differs, so it needs no outside reading: `types/`, `assets/` and `public/` join the
  layout, server state lives in react-query and the rest in React state (no store library), and
  file names, `index.ts` barrels and API mocking follow VIVO's rules, not Bulletproof React's.
- **Application types (section 12, new).** Type I applications (user-built, one pod, `uba-<name>`)
  follow sections 1–11 except what 12.4 lists, and merge on a passing CI run except for the files
  12.5 gives the dev team; Type II is everything else. Every repository records its type and
  standards version in `vivo-standards.json` (12.3). `node scripts/new-repo.ts --kind service --type 1` generates a
  Type I application, whose chart runs one pod (`singlePod: true`).
- **Skills as plugins (9.2).** The shared skills are no longer copied into repositories: they are
  three Claude Code plugins from this repository's `vivo` marketplace (`vivo-standards`,
  `vivo-service`, `vivo-ui`), enabled in each repository's `.claude/settings.json` and updated with
  every release. A session hook lists the changes released since the repository's
  `standardsVersion`, which don't apply to it until it upgrades.
- **One skill per section.** Each skill covers one section and its description starts with it
  (`Front end: Section 6.`). New skills: `licensing`, `repository`, `code-style`,
  `published-packages`, `releases`, `ci`, `security`, `service-test`, `ui-test`,
  `standards-upgrade` and `application-types`. `test` now covers 4.8 only; `dev` no longer lists the pre-PR checks (`ci`)
  or version plans (`releases`).

**Upgrade:**

1. Set `engines.node` to `^26.15.1` (services), `.nvmrc` to `26.15.1`, and Docker base images to
   `node:26.15.1-alpine` or later.
2. Delete the copies of the shared skills in `.claude/skills/`, commit a `.claude/settings.json`
   that enables the VIVO plugins (standards 9.2), and install them (`/plugin install
   vivo-standards@vivo`, and `vivo-service` and `vivo-ui` as they apply). Move anything the old
   copies' project blocks said that `CLAUDE.md` doesn't into `CLAUDE.md` (9.1).
3. Add component tests to a UI that has none (6.7). Move any state kept in a store library (Redux, Zustand, Jotai) into
   react-query or React state, and rename kebab-case component files to PascalCase (6.1).
4. Add `vivo-standards.json` with `"type": "II"` (or `"library"`), `"standardsVersion": "1.0.0"` and
   the outside systems the code calls (12.3).
