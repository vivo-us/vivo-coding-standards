import { orgRoom, userRoom } from "@exampleo-io/sdk";
import type { Caller } from "../middleware/auth.js";
import type { AppSocket } from "./types.js";
import { readsProjects } from "./auth.js";
import db from "../utils/db/index.js";

const PROJECT_ROOM =
  /^project:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

export const projectIdOfRoom = (room: string): string | null =>
  PROJECT_ROOM.exec(room)?.[1]?.toLowerCase() ?? null;

/** The rooms a socket is put in on connect, by what its caller may read. */
export const roomsOf = (caller: Caller): string[] => [
  userRoom(caller.userId),
  ...(readsProjects(caller) ? [orgRoom(caller.organizationId)] : []),
];

export const mayJoinProject = async (
  caller: Caller,
  projectId: string
): Promise<boolean> =>
  readsProjects(caller) &&
  (await db.projects.findInOrganization(projectId, caller.organizationId)) !==
    null;

/** Takes the socket out of every room its caller may no longer read. */
export const leaveLostRooms = async (socket: AppSocket): Promise<void> => {
  const { caller } = socket.data;
  const allowed = new Set(roomsOf(caller));
  for (const room of socket.rooms) {
    if (room === socket.id || allowed.has(room)) continue;
    const projectId = projectIdOfRoom(room);
    if (projectId && (await mayJoinProject(caller, projectId))) continue;
    await socket.leave(room);
  }
};
