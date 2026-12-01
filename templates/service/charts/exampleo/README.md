# exampleo chart

Runs Exampleo's API and worker as two Deployments from one image, with migrations as a
`pre-install,pre-upgrade` hook. Released with the image, at the same version:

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
  `REQUEST_HANDLER_KEY` and `ENCRYPTION_KEYS`; `encryptionKeyId` names the key that seals new
  values.

## Production defaults

- `api.replicaCount: 2` and `worker.replicaCount: 2`, each with a PodDisruptionBudget
  (`minAvailable: 1`) and a preferred anti-affinity spreading its pods over nodes.
- Requests and limits on both; liveness on `/health/live`, readiness on `/health/ready`, which
  fails while Postgres or Redis is down and while the pod drains.
- On SIGTERM a pod fails readiness, stops accepting, closes its sockets, finishes its requests and
  jobs, and exits within `SHUTDOWN_TIMEOUT_MS`, set from `terminationGracePeriodSeconds` less the
  API's `preStopSleepSeconds` and a margin.
- Nothing is kept on local disk: the root filesystem is read-only, with an `emptyDir` at `/tmp`.
- Sockets are WebSocket only, so the Service needs no session affinity.

`ci/*.yaml` are the values files CI lints the chart with.
