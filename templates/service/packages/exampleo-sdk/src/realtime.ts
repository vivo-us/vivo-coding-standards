// Types and names for Exampleo's socket.io endpoint. The SDK ships no socket
// client: connect with socket.io-client, typed with these interfaces.

export const SOCKET_PATH = "/ws";

/** The one event the server sends; each message is a hint to refetch. */
export const MESSAGE_EVENT = "message";

export const MESSAGE_TYPES = ["project.changed"] as const;

export type MessageType = (typeof MESSAGE_TYPES)[number];

export interface ProjectChangedMessage {
  type: "project.changed";
  /** The project to refetch. */
  id: string;
}

export type RealtimeMessage = ProjectChangedMessage;

export const ROOM_KINDS = ["user", "org", "project"] as const;

export type RoomKind = (typeof ROOM_KINDS)[number];

export const userRoom = (userId: string): string => `user:${userId}`;
export const orgRoom = (organizationId: string): string =>
  `org:${organizationId}`;
export const projectRoom = (projectId: string): string =>
  `project:${projectId}`;

/** Why the server refused a handshake, as `connect_error`'s message. */
export const CONNECT_REFUSALS = [
  "unauthorized",
  "organization_required",
  "too_many_connections",
  "server_full",
  "shutting_down",
  "server_error",
] as const;

export type ConnectRefusal = (typeof CONNECT_REFUSALS)[number];

export const SUBSCRIBE_ERROR_CODES = [
  "invalid_room",
  "forbidden",
  "not_found",
  "server_error",
] as const;

export type SubscribeErrorCode = (typeof SUBSCRIBE_ERROR_CODES)[number];

export type SubscribeAck =
  | { ok: true }
  | { ok: false; error: { code: SubscribeErrorCode; message: string } };

export interface ServerToClientEvents {
  message: (message: RealtimeMessage) => void;
}

export interface ClientToServerEvents {
  /** Joins a resource room (`project:<id>`); the server checks access. */
  subscribe: (room: string, ack: (result: SubscribeAck) => void) => void;
  unsubscribe: (room: string, ack: (result: SubscribeAck) => void) => void;
}

/** What a client passes as socket.io's `auth`. */
export interface SocketAuth {
  /** A Tereo access token. */
  token: string;
}
