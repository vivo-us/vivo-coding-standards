import type { ConnectRefusal } from "@exampleo-io/sdk";
import type { AppSocket } from "./types.js";
import env from "../env.js";

// Counted on this pod only: each pod caps what it holds itself, and nothing
// here is needed by another pod.
const perUser = new Map<string, number>();
let total = 0;

/** Takes a slot for the socket, or returns why it may not have one. */
export const claimSlot = (
  socket: AppSocket
): Extract<ConnectRefusal, "too_many_connections" | "server_full"> | null => {
  const { userId } = socket.data.caller;
  const held = perUser.get(userId) ?? 0;
  if (total >= env.SOCKET_MAX_PER_POD) return "server_full";
  if (held >= env.SOCKET_MAX_PER_USER) return "too_many_connections";
  perUser.set(userId, held + 1);
  total += 1;
  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    total -= 1;
    const left = (perUser.get(userId) ?? 1) - 1;
    if (left > 0) perUser.set(userId, left);
    else perUser.delete(userId);
  };
  socket.on("disconnect", release);
  socket.conn.once("close", release);
  return null;
};
