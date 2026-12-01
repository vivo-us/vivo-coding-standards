import { MESSAGE_EVENT, type RealtimeMessage } from "@exampleo-io/sdk";
import db from "../utils/db/index.js";

export interface RoomEmitter {
  to(rooms: string[]): {
    emit(event: typeof MESSAGE_EVENT, message: RealtimeMessage): unknown;
  };
}

const BATCH_SIZE = 100;

// At least once: a pod that dies between emit and delete leaves its claim to
// expire, and the next claim sends again. Messages are refetch hints, so a
// repeat is harmless.
export const relayRealtimeBatch = async (
  emitter: RoomEmitter,
  claimedBy: string
): Promise<number> => {
  const rows = await db.realtimeOutbox.claimBatch(claimedBy, BATCH_SIZE);
  for (const row of rows)
    emitter.to(row.rooms).emit(MESSAGE_EVENT, row.message);
  await db.realtimeOutbox.remove(rows.map((row) => row.id));
  return rows.length;
};
