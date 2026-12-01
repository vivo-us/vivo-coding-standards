import type { Caller } from "../middleware/auth.js";
import type { Server, Socket } from "socket.io";
import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from "@exampleo-io/sdk";

export interface SocketData {
  caller: Caller;
  /** The token's expiry, in seconds since the epoch, or null when it has none. */
  exp: number | null;
}

export type IOServer = Server<
  ClientToServerEvents,
  ServerToClientEvents,
  Record<string, never>,
  SocketData
>;

export type AppSocket = Socket<
  ClientToServerEvents,
  ServerToClientEvents,
  Record<string, never>,
  SocketData
>;
