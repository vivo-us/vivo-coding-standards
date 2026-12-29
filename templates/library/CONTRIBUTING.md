# Contributing

## Setup

```sh
fnm use   # or nvm use: Node 26.15.1, from .nvmrc
npm ci
```

## Making a change

1. Branch from `master` as `feature/`, `bugfix/`, `hotfix/` or `chore/` plus a lowercase, hyphenated description (`feature/42-websocket-rooms`). Title the PR as a Conventional Commits header, e.g. `feat(sdk): add project search` (standard 2.4).
2. Make the change with tests in `packages/core/src/tests/`.
3. If it changes the published package, add a version plan: `npm run version-plan`, and commit the
   file it writes in `.nx/version-plans/`. A breaking change is `major`.
4. Run the checks CI runs:

   ```sh
   npm run format && npm run sort-imports && npm run lint && npm run check \
     && npm run license:check && npm run build && npm run test:unit && npm run test:types \
     && npm run pack:check && npm run readme:check
   ```

5. Open a pull request using the template. It is squash-merged once CI passes and a code owner
   approves.

<!-- @oss-start -->

## License

By submitting a contribution you agree that it is licensed under the Apache License 2.0, as
section 5 of the license provides.

<!-- @oss-end -->
