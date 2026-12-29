# Contributing

## Setup

Node 26.15.1 (`.nvmrc`) and Docker. `npm install`, then follow the README's _Getting started_.

## Before a pull request

Run what CI runs (the README lists every step); at least:

```sh
npm run format && npm run sort-imports && npm run lint && npm run check
npm run test:unit && npm run test:int
npm run openapi:check            # when the API changed: npm run openapi:build -w exampleo
```

- Branch from `master` as `feature/`, `bugfix/`, `hotfix/` or `chore/` plus a lowercase, hyphenated description (`feature/42-websocket-rooms`). Title the PR as a Conventional Commits header, e.g. `feat(sdk): add project search` (standard 2.4). The PR is labelled from the prefix and squash-merged under its title.
- A change to `exampleo` or `@exampleo-io/sdk` needs a version plan: `npm run version-plan`,
  then commit the file in `.nx/version-plans/`. A breaking change is `major`, before 1.0 as well.
- Changing permissions or event types: `npm run tereo:provisioning -w exampleo` and commit the
  documents with the source.
- Describe the PR with the template in `.github/pull_request_template.md`.

<!-- @ui-start -->

- `exampleo-ui` ships in `exampleo`'s image (one release group, `core`), so a change to it needs
  a version plan too.

<!-- @ui-end -->

<!-- @oss-start -->

## License

By submitting a contribution you agree that it is licensed under the Apache License 2.0, as
section 5 of the license provides.

<!-- @oss-end -->
