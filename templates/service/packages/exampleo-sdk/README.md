# @exampleo-io/sdk

The typed client for Exampleo's API, and the names and types of its webhook events and socket
messages. App services and UIs use it to reach an Exampleo deployment.

```sh
npm install @exampleo-io/sdk @dianemo/core ioredis
```

ESM only, built on Node.js 26. Calls go through a [`@dianemo/core`](https://github.com/vivo-us/dianemo)
request handler, which keeps the client's Tereo token and rate limits in Redis so every replica
of the calling service shares them.

## A client

```ts
import {
  createExampleoClient,
  projectRoom,
  EVENT_TYPES,
} from "@exampleo-io/sdk";
import RequestHandler, { memoryBackend } from "@dianemo/core";

// One process only; services with replicas pass `redis` and `requestHandlerKey` instead.
const handler = new RequestHandler({
  key: "a-key-of-at-least-32-characters-0123456789",
  backend: memoryBackend(),
});

const exampleo = createExampleoClient({
  url: "https://exampleo.example.com",
  tereoUrl: "https://tereo.example.com",
  clientId: "billing-service",
  clientSecret: "tereo_sk_…",
  handler,
});

console.assert(projectRoom("0193…") === "project:0193…");
console.assert(EVENT_TYPES.includes("exampleo.project.created"));
await handler.stop();
```

With a running deployment, after `await exampleo.start()`:

```text
const project = await exampleo.projects.create({ name: "Apollo" }, { idempotencyKey: "order-17" });
const page = await exampleo.projects.list({ limit: 50 });
await exampleo.projects.update(project.id, { name: "Apollo 2" });
await exampleo.withToken(personToken).projects.archive(project.id);
const me = await exampleo.withToken(personToken).me.get(); // who the token is, and their permissions
await exampleo.stop();
```

- The client signs in to Tereo with `client_credentials`; `withToken(token)` makes the same calls
  with a person's token instead.
- A failed call throws `ExampleoError`, with `status`, `code` (Exampleo's `error` code) and
  `issues` on a validation failure.
- `update`, `archive` and `restore` take `{ ifMatch }` (an ETag; a stale one is refused with 412)
  and `idempotencyKey`.

## Realtime

The SDK ships no socket client; connect with `socket.io-client` typed with
`ServerToClientEvents` and `ClientToServerEvents`, at `SOCKET_PATH`, with `{ token }` as `auth`.
Each `message` is a `RealtimeMessage`, a hint to refetch. Room names come from `userRoom`,
`orgRoom` and `projectRoom`; handshake refusals are `CONNECT_REFUSALS`.

## License

Apache-2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
