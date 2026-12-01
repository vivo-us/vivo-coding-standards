import { callerOfToken, readsProjects, SocketRefusal } from "./auth.js";
import type { AppSocket, IOServer, SocketData } from "./types.js";
import { redis, socketChannelKey } from "../utils/redis.js";
import { createAdapter } from "@socket.io/redis-adapter";
import type { Server as HttpServer } from "node:http";
import { getTereo } from "../utils/tereo.js";
import { logger } from "../utils/logger.js";
import { claimSlot } from "./limits.js";
import type { Redis } from "ioredis";
import { Server } from "socket.io";
import env from "../env.js";
import {
  SOCKET_PATH,
  type ConnectRefusal,
  type SubscribeAck,
} from "@exampleo-io/sdk";
import {
  leaveLostRooms,
  mayJoinProject,
  projectIdOfRoom,
  roomsOf,
} from "./rooms.js";

const MAX_PACKET_BYTES = 16 * 1024;
// setTimeout's longest delay; a token living longer is re-armed then.
const MAX_TIMER_MS = 2 ** 31 - 1;

// Kept off socket.data, which the adapter sends to other pods.
const tokens = new WeakMap<AppSocket, string>();

let io: IOServer | null = null;
let pub: Redis | null = null;
let sub: Redis | null = null;
let recheckTimer: NodeJS.Timeout | null = null;
let recheckRun: Promise<void> | null = null;
let draining = false;

const refuse = (next: (err?: Error) => void, code: ConnectRefusal) =>
  next(new Error(code));

const authenticate = async (
  socket: AppSocket,
  next: (err?: Error) => void
): Promise<void> => {
  const token: unknown = socket.handshake.auth?.token;
  // The adapter sends the handshake to other pods in fetchSockets replies.
  if (socket.handshake.auth) delete socket.handshake.auth.token;
  if (typeof token !== "string" || token === "") {
    return refuse(next, "unauthorized");
  }
  try {
    const { caller, exp } = await callerOfToken(token);
    socket.data = { caller, exp } satisfies SocketData;
    tokens.set(socket, token);
    const refused = claimSlot(socket);
    if (refused) return refuse(next, refused);
    next();
  } catch (err) {
    if (err instanceof SocketRefusal) return refuse(next, err.code);
    logger.error({ err }, "Socket handshake failed");
    refuse(next, "server_error");
  }
};

// The client reconnects with a fresh token, whose permissions are read again.
const closeAtExpiry = (socket: AppSocket) => {
  const { exp } = socket.data;
  if (exp === null) return;
  let timer: NodeJS.Timeout | undefined;
  const arm = () => {
    const remaining = exp * 1000 - Date.now();
    if (remaining <= 0) {
      socket.disconnect(true);
      return;
    }
    timer = setTimeout(arm, Math.min(remaining, MAX_TIMER_MS));
    timer.unref();
  };
  arm();
  socket.on("disconnect", () => clearTimeout(timer));
};

const answer = (ack: unknown, result: SubscribeAck) => {
  if (typeof ack === "function") ack(result);
};

const handleSubscriptions = (socket: AppSocket) => {
  socket.on("subscribe", async (room, ack) => {
    const projectId = typeof room === "string" ? projectIdOfRoom(room) : null;
    if (!projectId) {
      return answer(ack, {
        ok: false,
        error: { code: "invalid_room", message: "Rooms are project:<id>" },
      });
    }
    if (!readsProjects(socket.data.caller)) {
      return answer(ack, {
        ok: false,
        error: {
          code: "forbidden",
          message: "Requires exampleo.projects.read",
        },
      });
    }
    try {
      if (!(await mayJoinProject(socket.data.caller, projectId))) {
        return answer(ack, {
          ok: false,
          error: { code: "not_found", message: "Project not found" },
        });
      }
      await socket.join(room);
      answer(ack, { ok: true });
    } catch (err) {
      logger.error({ err, room }, "Socket subscribe failed");
      answer(ack, {
        ok: false,
        error: { code: "server_error", message: "Subscribe failed" },
      });
    }
  });
  socket.on("unsubscribe", async (room, ack) => {
    if (typeof room === "string" && projectIdOfRoom(room)) {
      await socket.leave(room);
      return answer(ack, { ok: true });
    }
    answer(ack, {
      ok: false,
      error: { code: "invalid_room", message: "Rooms are project:<id>" },
    });
  });
};

/**
 * Asks Tereo again about every socket's token: one Tereo no longer accepts
 * closes the socket; one whose permissions shrank leaves the rooms it lost.
 */
export const recheckSockets = async (): Promise<void> => {
  if (!io) return;
  for (const socket of io.of("/").sockets.values()) {
    const token = tokens.get(socket);
    if (!token || socket.disconnected) continue;
    try {
      await getFreshCaller(socket, token);
    } catch (err) {
      if (err instanceof SocketRefusal) {
        socket.disconnect(true);
        continue;
      }
      logger.error({ err }, "Re-checking a socket's token failed");
    }
  }
};

const getFreshCaller = async (socket: AppSocket, token: string) => {
  // Past the introspection cache, so a revoked token is seen at once.
  await getTereo().auth.invalidateToken(token);
  const { caller } = await callerOfToken(token);
  socket.data.caller = caller;
  await leaveLostRooms(socket);
};

export const attachSockets = (http: HttpServer): void => {
  pub = redis.duplicate();
  sub = redis.duplicate();
  for (const client of [pub, sub]) {
    client.on("error", (err) => logger.error({ err }, "Socket Redis error"));
  }
  const server: IOServer = new Server(http, {
    path: SOCKET_PATH,
    // WebSocket only: long-polling would need sticky sessions across pods.
    transports: ["websocket"],
    // The token comes in the handshake's auth, never a cookie.
    cors: { origin: env.CORS_ORIGINS, credentials: false },
    maxHttpBufferSize: MAX_PACKET_BYTES,
  });
  server.adapter(createAdapter(pub, sub, { key: socketChannelKey() }));
  server.use((_socket, next) =>
    draining ? refuse(next, "shutting_down") : next()
  );
  server.use((socket, next) => void authenticate(socket, next));
  server.on("connection", (socket) => {
    void socket.join(roomsOf(socket.data.caller));
    closeAtExpiry(socket);
    handleSubscriptions(socket);
  });
  io = server;

  recheckTimer = setInterval(() => {
    if (recheckRun) return;
    recheckRun = recheckSockets()
      .catch((err: unknown) => logger.error({ err }, "Socket re-check failed"))
      .finally(() => {
        recheckRun = null;
      });
  }, env.SOCKET_RECHECK_INTERVAL_MS);
  recheckTimer.unref();
  logger.info({ path: SOCKET_PATH }, "Sockets attached");
};

/** Refuses new handshakes and closes this pod's sockets; clients reconnect elsewhere. */
export const drainSockets = async (): Promise<void> => {
  draining = true;
  if (recheckTimer) clearInterval(recheckTimer);
  recheckTimer = null;
  await recheckRun;
  // local: through the adapter, a plain disconnect would reach every pod's sockets.
  io?.local.disconnectSockets(true);
};

export const closeSockets = async (): Promise<void> => {
  await drainSockets();
  // Not io.close(), which would close the HTTP server the API drains itself.
  io?.engine.close();
  io = null;
  await Promise.all(
    [pub, sub].map((client) => client?.quit().catch(() => client.disconnect()))
  );
  pub = null;
  sub = null;
};
