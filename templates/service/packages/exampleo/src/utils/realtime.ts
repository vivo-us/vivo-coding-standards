import { orgRoom, projectRoom, type RealtimeMessage } from "@exampleo-io/sdk";
import type { Prisma } from "./db/prisma.js";
import db from "./db/index.js";

// Written in the change's transaction: the worker sends it only once the
// change has committed, and never for one rolled back.
export const publish = (
  tx: Prisma.TransactionClient,
  rooms: string[],
  message: RealtimeMessage
) => db.realtimeOutbox.add(tx, rooms, message);

export const publishProjectChanged = (
  tx: Prisma.TransactionClient,
  project: { id: string; organizationId: string }
) =>
  publish(tx, [projectRoom(project.id), orgRoom(project.organizationId)], {
    type: "project.changed",
    id: project.id,
  });
