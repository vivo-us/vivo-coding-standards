# Contributing

This repository holds standards, not code. A change here changes what every VIVO open-source
repository must do, so every PR needs a maintainer's approval (see [CODEOWNERS](.github/CODEOWNERS)).

## Making a change

1. Branch from `master` as `feature/`, `bugfix/`, `hotfix/` or `chore/` plus a lowercase, hyphenated description (`feature/42-websocket-rooms`). Title the PR as a Conventional Commits header, e.g. `feat(sdk): add project search` (standard 2.4).
2. Edit the section in `standards/`, or the skill in `skills/`. Keep each rule something a
   reviewer can check: say what, where, and how it is enforced.
3. If the change makes existing repositories fall short, say which ones in the PR, and file an
   issue in each once it merges.
4. Run Prettier on what you changed: `npx prettier@3 --write <files>`. CI checks it.
5. Open a PR with the template. It is squash-merged.

## License

By submitting a contribution you agree that it is licensed under the Apache License 2.0, as
section 5 of the license provides.
