# Realtime

Exampleo pushes hints over socket.io at `/ws`, so a UI can refetch what changed instead of
polling. A message never carries the data itself: it says what to refetch.

## Connecting

```ts
import { io, type Socket } from "socket.io-client";
import {
  SOCKET_PATH,
  type ServerToClientEvents,
  type ClientToServerEvents,
} from "@exampleo-io/sdk";

const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(url, {
  path: SOCKET_PATH,
  transports: ["websocket"],
  auth: { token: tereoAccessToken },
});
```

- WebSocket only, no long-polling, so pods need no sticky sessions.
- The Tereo access token goes in the handshake's `auth`; there are no cookies and no credentialed
  CORS. Browsers may connect from the origins in `CORS_ORIGINS`.
- A refused handshake fails with `connect_error`, whose message is the code:
  `unauthorized` (no token, or one Tereo does not accept), `organization_required`,
  `too_many_connections` (over `SOCKET_MAX_PER_USER` on this pod), `server_full` (over
  `SOCKET_MAX_PER_POD`), `shutting_down` (the pod is draining; reconnect) or `server_error`.
- The socket closes when its token expires, and when a re-check finds Tereo no longer accepts it
  (every `SOCKET_RECHECK_INTERVAL_MS`). Reconnect with a fresh token.

## Rooms

Rooms are named `<kind>:<id>` (`userRoom`, `orgRoom`, `projectRoom` in the SDK).

| Room                   | Joined                                    | Receives                                 |
| ---------------------- | ----------------------------------------- | ---------------------------------------- |
| `user:<userId>`        | on connect                                | hints meant for that user                |
| `org:<organizationId>` | on connect, with `exampleo.projects.read` | every project change in the organization |
| `project:<id>`         | by `subscribe`                            | that project's changes                   |

A re-check that finds the caller lost `exampleo.projects.read` takes the socket out of its `org`
and `project` rooms.

## Messages

One event, `message`, with a `RealtimeMessage`:

| `type`            | Fields | Refetch                                           |
| ----------------- | ------ | ------------------------------------------------- |
| `project.changed` | `id`   | `GET /v1/projects/{id}` (and any list showing it) |

Delivery is at least once and unordered, and nothing is replayed: after a reconnect, refetch
what is on screen.

## Client events

`subscribe(room, ack)` joins `project:<id>` when the caller may read that project;
`unsubscribe(room, ack)` leaves it. Each ack is `{ ok: true }` or `{ ok: false, error: { code,
message } }`. Codes: `invalid_room`, `forbidden` (no `exampleo.projects.read`), `not_found`,
`server_error`.

## How a message is sent

1. The change writes a row to `exampleo.realtime_outbox` in its own transaction, beside its audit
   entry and webhook event (`src/utils/realtime.ts`). A rolled-back change leaves none.
2. The worker's `realtimeRelay` job claims committed rows (`FOR UPDATE SKIP LOCKED`, so any number
   of worker pods share the work) and publishes each to its rooms with `@socket.io/redis-emitter`.
3. Every API pod's socket.io Redis adapter receives it and delivers it to its own sockets in those
   rooms. API pods never emit themselves.

This sits beside the Tereo SDK's outbox (`core.core_outbox`), which carries audit entries and
webhook events to Tereo with its own reaper; realtime hints never leave the deployment, so they
have their own table and relay.
