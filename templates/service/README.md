# Exampleo

Exampleo keeps an app's projects: create, change, archive and restore them, see who did what, and
hear about changes as they happen. It is an app service on [Tereo](https://github.com/vivo-us/tereo),
which signs its callers in, decides their permissions and carries its audit entries and webhook
events. Each app deploys its own Exampleo beside its own Tereo.

## Packages

| Package                                      | Published                        | Where                                                                          |
| -------------------------------------------- | -------------------------------- | ------------------------------------------------------------------------------ |
| `exampleo` (`packages/exampleo`)             | No; ships as the container image | `ghcr.io/vivo-us/exampleo`, Helm chart `oci://ghcr.io/vivo-us/charts/exampleo` |
| `@exampleo-io/sdk` (`packages/exampleo-sdk`) | Yes                              | npm                                                                            |

<!-- @ui-start -->

The UI, `exampleo-ui` (`packages/exampleo-ui`), is not published: the server's image carries its
build and serves it at `/`.
<!-- @type2-start -->

Its end-to-end tests are `exampleo-e2e` (`packages/exampleo-e2e`).
<!-- @type2-end -->

<!-- @ui-end -->

## Getting started

The whole stack from source, with no `.env` needed (Node 26.15.1 and Docker):

```sh
npm install
docker compose up --build        # Exampleo on http://localhost:4041, Tereo on :4031
```

<!-- @ui-start -->

To sign in to the UI at http://localhost:4041, set Tereo up first: its log has a setup token
(`docker compose logs tereo | grep "not set up"`) for the setup screen at http://localhost:4031,
which creates the first admin. There, give the user you sign in with a role holding an
`exampleo.projects.*` permission and membership of an organization, then sign in to Exampleo.

<!-- @ui-end -->

For development, run the backing services in Docker and the server on the host:

```sh
docker compose up -d postgres redis tereo
cp packages/exampleo/.env.example packages/exampleo/.env
npm run prisma:generate && npx nx run @exampleo-io/sdk:build
npm run db:migrate:deploy -w exampleo
npm run dev -w exampleo
npm run dev -w exampleo-ui       # the UI on http://localhost:4040, calling the server on :4041 # @ui-ignore
```

Tests: `npm run test:unit` needs nothing; `npm run test:int` starts Postgres, Redis and a released
Tereo (`docker-compose.test.yml`), runs the integration suite against them, and stops them.
<!-- @type2-start -->
<!-- @ui-start -->

`npm run test:e2e` builds the stack from source (`packages/exampleo-e2e/docker-compose.yml`),
drives the UI in Chromium through sign-in and every feature, and stops it; `npm run e2e:browsers`
installs Chromium first. `KEEP_E2E_STACK=1` keeps the stack for `npm run e2e -w exampleo-e2e`.
<!-- @ui-end -->
<!-- @type2-end -->

### CI steps (`ci:steps`)

CI runs `npm ci`, then these root scripts in order; `template.json` lists the same:

1. `prisma:generate`
2. `format:check`
3. `sort-imports:check`
4. `lint`
5. `check`
6. `license:check`
7. `build`
8. `test:unit`
9. `test:types`
10. `test:int`
11. `pack:check`
12. `readme:check`
13. `openapi:check`
14. `helm:lint`
15. `docker:smoke`

<!-- @type2-start -->

16. `e2e:browsers` <!-- @ui-ignore -->
17. `test:e2e` <!-- @ui-ignore -->

<!-- @type2-end -->

## Deploy

- **Images**, each tagged `<version>`, `<major>.<minor>` and `latest`, amd64 and arm64:
  - `ghcr.io/vivo-us/exampleo`: the app. One image runs as `ROLE=api`, `worker` or `all`.
  - `ghcr.io/vivo-us/exampleo-migrate`: the Prisma CLI and the migrations, kept out of the app
    image; its default command applies the migrations (`prisma migrate deploy`) and exits.
- **Helm chart**: `oci://ghcr.io/vivo-us/charts/exampleo`, at the images' version. Separate API and
  worker Deployments, migrations as a hook, external Postgres and Redis; see
  [charts/exampleo/README.md](charts/exampleo/README.md) for what they need.
- **Tereo**: add `packages/exampleo/tereo-provisioning.json` of the same release to Tereo's
  provisioning documents, with `EXAMPLEO_CLIENT_SECRET` in Tereo's environment set to the value of
  Exampleo's `TEREO_CLIENT_SECRET`.
- **Configuration**: [docs/configuration.md](packages/exampleo/docs/configuration.md).

## Documentation

- [Projects](packages/exampleo/docs/projects.md): the API, its side effects and jobs
- [Realtime](packages/exampleo/docs/realtime.md): sockets, rooms and messages
- [UI](packages/exampleo/docs/ui.md): how the server serves the UI and signs it in <!-- @ui-ignore -->
- [Errors](packages/exampleo/docs/errors.md): the error shape and every code
- [Configuration](packages/exampleo/docs/configuration.md): every environment variable
- [API reference](packages/exampleo/openapi/bundled-openapi.yaml): OpenAPI 3.1
- [Tests](packages/exampleo/src/tests/README.md) and [SDK](packages/exampleo-sdk/README.md)

## Current state

- Projects: create, list, get, update, archive, restore and activity, with ETags, idempotency
  keys, rate limits, an encrypted write-only token and a homepage checked through an SSRF guard.
- Realtime hints over socket.io, sent from an outbox after commit.
- `GET /v1/me`: the caller and the Exampleo permissions they hold.
- The UI: projects (list, create, edit with `If-Match`, archive and restore), activity, the <!-- @ui-ignore -->
  write-only API token and the homepage check, live over the socket; Playwright tests of each <!-- @ui-ignore -->
  in Chromium against the whole stack. <!-- @ui-ignore -->
- Jobs: realtime relay, homepage checks, idempotency-key cleanup, activity partitions, outbox
  retention.
- Not covered: a second organization in the test stack (cross-organization isolation is not tested
  against a real second tenant), and per-user socket caps across pods (they are per pod).

## License

Apache-2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
