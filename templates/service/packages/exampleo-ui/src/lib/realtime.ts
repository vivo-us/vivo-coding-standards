import { useQueryClient, type QueryKey } from "@tanstack/react-query";
import { io, type Socket } from "socket.io-client";
import type {
  projectRoom as sdkProjectRoom,
  SOCKET_PATH as SDK_SOCKET_PATH,
  ClientToServerEvents,
  RealtimeMessage,
  ServerToClientEvents,
  SocketAuth,
} from "@exampleo-io/sdk";
import {
  activeConfig,
  hasSession,
  readTokens,
  refreshTokens,
  useAuth,
} from "@tereo-io/react";
import {
  createContext,
  createElement,
  useContext,
  useEffect,
  useEffectEvent,
  useMemo,
  useState,
  type ReactNode,
} from "react";

// The SDK's values, typed from it so a change there fails the type check; the
// UI takes only types from the SDK, whose runtime is for Node.
const SOCKET_PATH: typeof SDK_SOCKET_PATH = "/ws";
export const projectRoom: typeof sdkProjectRoom = (projectId) =>
  `project:${projectId}`;

type AppSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

/** `live` once connected; `connecting` while (re)connecting; `offline` signed out. */
export type RealtimeStatus = "offline" | "connecting" | "live";

export interface RealtimeSubscription {
  /** A resource room to join while subscribed (`projectRoom(id)`); the organization's room is joined anyway. */
  room?: string;
  /** The queries a message makes stale. */
  invalidates: (message: RealtimeMessage) => QueryKey[];
}

interface RealtimeContextValue {
  status: RealtimeStatus;
  subscribe: (subscription: RealtimeSubscription) => () => void;
}

const RealtimeContext = createContext<RealtimeContextValue | null>(null);

const MAX_RETRY_MS = 30_000;

/** The access token, renewed first when it is about to expire. */
export const freshAccessToken = async (): Promise<string> => {
  const tokens = readTokens();
  const fresh =
    tokens &&
    Date.now() < tokens.expiresAt - activeConfig().tokenExpirationBuffer;
  if (fresh || !hasSession()) return tokens?.access_token ?? "";
  return (await refreshTokens()).access_token;
};

/** The subscribers and the rooms they want, kept across reconnects; never rendered. */
class Subscriptions {
  private socket: AppSocket | null = null;
  private readonly all = new Set<RealtimeSubscription>();
  // Rooms by how many subscribers want them.
  private readonly rooms = new Map<string, number>();

  attach(socket: AppSocket | null) {
    this.socket = socket;
  }

  /** Joins every wanted room again: a new connection starts in none. */
  rejoin() {
    for (const room of this.rooms.keys()) this.emit("subscribe", room);
  }

  invalidations(message: RealtimeMessage): QueryKey[] {
    return [...this.all].flatMap((s) => s.invalidates(message));
  }

  add = (subscription: RealtimeSubscription) => {
    this.all.add(subscription);
    const { room } = subscription;
    if (room) {
      const count = this.rooms.get(room) ?? 0;
      this.rooms.set(room, count + 1);
      if (count === 0) this.emit("subscribe", room);
    }
    return () => {
      this.all.delete(subscription);
      if (!room) return;
      const count = (this.rooms.get(room) ?? 1) - 1;
      if (count > 0) return void this.rooms.set(room, count);
      this.rooms.delete(room);
      this.emit("unsubscribe", room);
    };
  };

  private emit(event: "subscribe" | "unsubscribe", room: string) {
    // A refused room (gone, or no access) just stays quiet.
    if (this.socket?.connected) this.socket.emit(event, room, () => {});
  }
}

/**
 * The tab's one socket to the server, open while someone is signed in. A
 * message invalidates the queries its subscribers name; a reconnect
 * invalidates every active query, since nothing is replayed.
 */
export const RealtimeProvider = ({ children }: { children: ReactNode }) => {
  const { isSignedIn } = useAuth();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<RealtimeStatus>("offline");
  const [subscriptions] = useState(() => new Subscriptions());

  useEffect(() => {
    if (!isSignedIn) return;
    const socket: AppSocket = io({
      path: SOCKET_PATH,
      // WebSocket only: any pod can take the connection, no sticky sessions.
      transports: ["websocket"],
      // Called on every (re)connect, so a reconnect sends a fresh token.
      auth: (send) => {
        freshAccessToken().then(
          (token) => send({ token } satisfies SocketAuth),
          () => send({ token: "" } satisfies SocketAuth)
        );
      },
    });
    subscriptions.attach(socket);
    let connectedBefore = false;
    let attempts = 0;
    let retry: ReturnType<typeof setTimeout> | undefined;

    socket.on("connect", () => {
      attempts = 0;
      setStatus("live");
      subscriptions.rejoin();
      if (connectedBefore) {
        void queryClient.invalidateQueries({ type: "active" });
      }
      connectedBefore = true;
    });
    socket.on("disconnect", (reason) => {
      if (reason === "io client disconnect") return setStatus("offline");
      setStatus("connecting");
      // The server closes a socket whose token expired or that it drains;
      // socket.io leaves those closed.
      if (reason === "io server disconnect") socket.connect();
    });
    socket.on("connect_error", () => {
      setStatus("connecting");
      // A refused handshake (an expired token, a full pod) is not retried by
      // socket.io itself.
      if (socket.active) return;
      clearTimeout(retry);
      retry = setTimeout(
        () => socket.connect(),
        Math.min(MAX_RETRY_MS, 1000 * 2 ** attempts++)
      );
    });
    socket.on("message", (message) => {
      for (const queryKey of subscriptions.invalidations(message)) {
        void queryClient.invalidateQueries({ queryKey });
      }
    });

    return () => {
      clearTimeout(retry);
      subscriptions.attach(null);
      socket.disconnect();
    };
  }, [isSignedIn, queryClient, subscriptions]);

  const value = useMemo(
    () => ({ status, subscribe: subscriptions.add }),
    [status, subscriptions]
  );
  return createElement(RealtimeContext.Provider, { value }, children);
};

/**
 * Live updates for a screen: joins `room` (if any) while mounted and
 * invalidates the queries `invalidates` names for each message. Without a
 * subscription it only reports the socket's status.
 */
export const useRealtime = (
  subscription?: RealtimeSubscription
): RealtimeStatus => {
  const context = useContext(RealtimeContext);
  if (!context) throw new Error("useRealtime is used outside RealtimeProvider");
  const { subscribe, status } = context;
  const room = subscription?.room;
  const subscribed = !!subscription;
  const invalidates = useEffectEvent((message: RealtimeMessage) =>
    subscription ? subscription.invalidates(message) : []
  );

  useEffect(() => {
    if (!subscribed) return;
    return subscribe({ room, invalidates: (m) => invalidates(m) });
  }, [subscribe, room, subscribed]);

  return status;
};
