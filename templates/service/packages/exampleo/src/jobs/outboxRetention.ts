import db from "../utils/db/index.js";
import env from "../env.js";

// Plain deletes by age: running on several pods at once only means some find
// nothing left to delete.
export const runOutboxRetention = async () => ({
  realtime: await db.realtimeOutbox.deleteOlderThan(
    env.REALTIME_OUTBOX_RETENTION_HOURS
  ),
  deadLettered: await db.coreOutbox.deleteDeadLettered(
    env.OUTBOX_DEAD_LETTER_RETENTION_DAYS
  ),
});
