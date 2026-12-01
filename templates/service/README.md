# Exampleo

Exampleo keeps an app's projects: create, change, archive and restore them, see who did what, and
hear about changes as they happen. It is an app service on [Tereo](https://github.com/vivo-us/tereo),
which signs its callers in, decides their permissions and carries its audit entries and webhook
events. Each app deploys its own Exampleo beside its own Tereo.

## Packages

| Package                                      | Published                                  | Where                                                                          |
| -------------------------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------ |
| `exampleo` (`packages/exampleo`)             | No; ships as the container image           | `ghcr.io/vivo-us/exampleo`, Helm chart `oci://ghcr.io/vivo-us/charts/exampleo` |
| `@exampleo-io/sdk` (`packages/exampleo-sdk`) | Yes                                        | npm                                                                            |
| `exampleo-ui` (`packages/exampleo-ui`)       | No; built into the image and served at `/` | —                                                                              | <!-- @ui-ignore --> |

## Getting started

The whole stack from source, with no `.env` needed (Node 26 and Docker):

```sh
npm install
docker compose up --build        # Exampleo on http://localhost:4041, Tereo on :4031
```

For development, run the backing services in Docker and the server on the host:

```sh
docker compose up -d postgres redis tereo
cp packages/exampleo/.env.example packages/exampleo/.env
npm run prisma:generate && npx nx run @exampleo-io/sdk:build
npm run db:migrate:deploy -w exampleo
npm run dev -w exampleo
```

Tests: `npm run test:unit` needs nothing; `npm run test:int` starts Postgres, Redis and a released
Tereo (`docker-compose.test.yml`), runs the integration suite against them, and stops them.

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

## Deploy

- **Image**: `ghcr.io/vivo-us/exampleo:<version>` (also `<major>.<minor>` and `latest`), amd64 and
  arm64. One image runs as `ROLE=api`, `worker` or `all`; `./migrate.sh` applies the migrations.
- **Helm chart**: `oci://ghcr.io/vivo-us/charts/exampleo`, at the image's version. Separate API and
  worker Deployments, migrations as a hook, external Postgres and Redis; see
  [charts/exampleo/README.md](charts/exampleo/README.md) for what they need.
- **Tereo**: add `packages/exampleo/tereo-provisioning.json` of the same release to Tereo's
  provisioning documents, with `EXAMPLEO_CLIENT_SECRET` in Tereo's environment set to the value of
  Exampleo's `TEREO_CLIENT_SECRET`.
- **Configuration**: [docs/configuration.md](packages/exampleo/docs/configuration.md).

## Documentation

- [Projects](packages/exampleo/docs/projects.md): the API, its side effects and jobs
- [Realtime](packages/exampleo/docs/realtime.md): sockets, rooms and messages
- [Errors](packages/exampleo/docs/errors.md): the error shape and every code
- [Configuration](packages/exampleo/docs/configuration.md): every environment variable
- [API reference](packages/exampleo/openapi/bundled-openapi.yaml): OpenAPI 3.1
- [Tests](packages/exampleo/src/tests/README.md) and [SDK](packages/exampleo-sdk/README.md)

## Current state

- Projects: create, list, get, update, archive, restore and activity, with ETags, idempotency
  keys, rate limits, an encrypted write-only token and a homepage checked through an SSRF guard.
- Realtime hints over socket.io, sent from an outbox after commit.
- Jobs: realtime relay, homepage checks, idempotency-key cleanup, activity partitions, outbox
  retention.
- Not yet: a second organization in the test stack (cross-organization isolation is not tested
  against a real second tenant), and per-user socket caps across pods (they are per pod).

## License

Apache-2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
