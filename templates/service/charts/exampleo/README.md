# exampleo chart

Runs Exampleo's API and worker as two Deployments from one image (`ghcr.io/vivo-us/exampleo`),
with migrations as a `pre-install,pre-upgrade` hook Job from the migrate image
(`ghcr.io/vivo-us/exampleo-migrate`, which carries the Prisma CLI the app image leaves out).
Released with both images, at the same version:

```sh
helm install exampleo oci://ghcr.io/vivo-us/charts/exampleo --version <version> -f values.yaml
```

## What it needs

- **Postgres 18**, Exampleo's own database. Run it highly available (a managed service, or an
  operator with a synchronous standby) with point-in-time recovery: continuous WAL archiving and
  daily base backups, restores tested. Exampleo holds projects and the outbox rows that carry its
  audit entries and webhook events to Tereo, so losing data loses those too.
- **Redis 7**, with persistence (AOF) and failover (a managed service, or Sentinel). It holds the
  rate-limit counters, the SDK's tokens and caches, and the socket.io adapter's channels; a
  restart loses only those, but every pod depends on it while running.
- **Tereo**, with this release's `tereo-provisioning.json` among its provisioning documents.
- A Secret (`secrets.existingSecret`) with `DATABASE_URL`, `REDIS_URL`, `TEREO_CLIENT_SECRET`,
  `REQUEST_HANDLER_KEY`, `ENCRYPTION_KEYS` and `CURSOR_KEYS`; `encryptionKeyId` names the key
  that seals new values and `cursorKeyId` the key that signs new list cursors.

<!-- @ui-start -->

- **For the UI** at `/`: a login client in a provisioning document of Tereo (public, redirect URI
  `<Exampleo's origin>/callback`, post-logout `<origin>/signed-out`, audience `exampleo`,
  `liveEvents: true`, `consentRequired: false`; see `packages/exampleo-ui/tereo-dev-client.json`),
  its id as `ui.clientId`, Exampleo's origin in Tereo's `CORS_ALLOWED_ORIGINS`, and `ui.tereoUrl`
  when `tereoUrl` is an address browsers can't reach. Exampleo and Tereo must be on the same site
  (`exampleo.example.com` and `tereo.example.com`): Tereo's refresh cookie is `SameSite`.

<!-- @ui-end -->

## Production defaults

<!-- @type1-start -->

This is a Type I application (standards 12.4): `singlePod: true` runs one Deployment with
`ROLE=all` and one replica, without the worker Deployment, PodDisruptionBudgets or anti-affinity
below. Setting it to `false` gives the defaults below, as promotion to Type II does.

<!-- @type1-end -->

- `api.replicaCount: 2` and `worker.replicaCount: 2`, each with a PodDisruptionBudget
  (`minAvailable: 1`) and a preferred anti-affinity spreading its pods over nodes.
- Requests and limits on both; liveness on `/health/live`, readiness on `/health/ready`, which
  fails while the pod starts and while it drains. It doesn't fail on a Postgres or Redis outage,
  which would take every pod out at once; requests answer `503 temporarily_unavailable` instead.
- On SIGTERM a pod fails readiness, stops accepting, closes its sockets, finishes its requests and
  jobs, and exits within `SHUTDOWN_TIMEOUT_SECONDS`, set from `terminationGracePeriodSeconds` less the
  API's `preStopSleepSeconds` and a margin.
- Nothing is kept on local disk: the root filesystem is read-only, with an `emptyDir` at `/tmp`.
- Sockets are WebSocket only, so the Service needs no session affinity.

`ci/*.yaml` are the values files CI lints the chart with.
