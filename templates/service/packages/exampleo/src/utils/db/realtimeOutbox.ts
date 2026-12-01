import { prisma, withStatementTimeout } from "./prisma.js";
import type { RealtimeMessage } from "@exampleo-io/sdk";
import type { Prisma } from "./prisma.js";
import env from "../../env.js";

// A claim older than this belongs to a pod that died mid-batch.
const CLAIM_TTL_SECONDS = 30;

export interface RealtimeRow {
  id: bigint;
  rooms: string[];
  message: RealtimeMessage;
}

export const add = async (
  tx: Prisma.TransactionClient,
  rooms: string[],
  message: RealtimeMessage
): Promise<void> => {
  await tx.realtimeOutbox.create({
    data: { rooms, message: { ...message } },
  });
};

// SKIP LOCKED lets every worker pod claim a batch at once without waiting on,
// or taking, another's rows.
export const claimBatch = (
  claimedBy: string,
  limit: number
): Promise<RealtimeRow[]> =>
  prisma.$queryRaw<RealtimeRow[]>`
    UPDATE "exampleo"."realtime_outbox"
    SET "claimed_at" = NOW(), "claimed_by" = ${claimedBy}
    WHERE "id" IN (
      SELECT "id" FROM "exampleo"."realtime_outbox"
      WHERE "claimed_at" IS NULL
        OR "claimed_at" < NOW() - make_interval(secs => ${CLAIM_TTL_SECONDS}::int)
      ORDER BY "id"
      LIMIT ${limit}
      FOR UPDATE SKIP LOCKED
    )
    RETURNING "id", "rooms", "message"`;

export const remove = async (ids: bigint[]): Promise<void> => {
  if (ids.length === 0) return;
  await prisma.realtimeOutbox.deleteMany({ where: { id: { in: ids } } });
};

// A hint nobody sent within the retention is stale: clients refetch on
// reconnect anyway.
export const deleteOlderThan = (hours: number) =>
  withStatementTimeout(
    env.DB_LONG_STATEMENT_TIMEOUT_MS,
    (tx) => tx.$executeRaw`
      DELETE FROM "exampleo"."realtime_outbox"
      WHERE "created_at" < NOW() - make_interval(hours => ${hours}::int)`
  );
