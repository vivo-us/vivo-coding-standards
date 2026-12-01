import db from "../utils/db/index.js";

export const IDEMPOTENCY_CLEANUP_LOCK = "exampleo:idempotency-key-cleanup";

/** Deleted rows, or null when another pod holds the job's lock. */
export const cleanupIdempotencyKeys = (): Promise<number | null> =>
  db.idempotencyKeys.deleteExpired(IDEMPOTENCY_CLEANUP_LOCK);
