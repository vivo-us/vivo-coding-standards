import { io, type Socket } from "socket.io-client";
import { baseUrl } from "./http.js";
import {
  SOCKET_PATH,
  type ClientToServerEvents,
  type RealtimeMessage,
  type ServerToClientEvents,
} from "@exampleo-io/sdk";

export type TestSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

const opened: TestSocket[] = [];

/** Connects with `token`; resolves once connected, rejects with the refusal's code. */
export const connectSocket = (token?: string): Promise<TestSocket> => {
  const socket: TestSocket = io(baseUrl(), {
    path: SOCKET_PATH,
    transports: ["websocket"],
    auth: token === undefined ? {} : { token },
    reconnection: false,
    forceNew: true,
  });
  opened.push(socket);
  return new Promise((resolve, reject) => {
    socket.once("connect", () => resolve(socket));
    socket.once("connect_error", (err) => {
      socket.close();
      reject(err);
    });
  });
};

export const closeSockets = (): void => {
  for (const socket of opened.splice(0)) socket.close();
};

/** Collects every message the socket receives from now on. */
export const collectMessages = (socket: TestSocket): RealtimeMessage[] => {
  const received: RealtimeMessage[] = [];
  socket.on("message", (message) => received.push(message));
  return received;
};

export const waitUntil = async (
  check: () => boolean,
  timeoutMs = 10_000
): Promise<void> => {
  const deadline = Date.now() + timeoutMs;
  while (!check()) {
    if (Date.now() > deadline) throw new Error("Timed out waiting");
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
};

export const sleep = (ms: number) =>
  new Promise((resolve) => setTimeout(resolve, ms));
