import { prisma, withStatementTimeout } from "./prisma.js";
import type { Prisma } from "./prisma.js";
import env from "../../env.js";

// A claim left unfinished this long (its pod died mid-request) may be taken over.
const ABANDONED_AFTER_SECONDS = 60;

export interface StoredKey {
  id: string;
  requestHash: string;
  statusCode: number | null;
  responseBody: unknown;
}

/**
 * Claims `key` for this request, or returns null when another request holds
 * it: unexpired, and finished or still running.
 */
export const claim = async (input: {
  userId: string;
  key: string;
  method: string;
  path: string;
  requestHash: string;
  ttlHours: number;
}): Promise<string | null> => {
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    INSERT INTO "exampleo"."idempotency_keys"
      ("id", "user_id", "key", "method", "path", "request_hash", "expires_at")
    VALUES (
      gen_random_uuid(), ${input.userId}::uuid, ${input.key}, ${input.method},
      ${input.path}, ${input.requestHash},
      NOW() + make_interval(hours => ${input.ttlHours}::int)
    )
    ON CONFLICT ("user_id", "key") DO UPDATE SET
      "method" = EXCLUDED."method",
      "path" = EXCLUDED."path",
      "request_hash" = EXCLUDED."request_hash",
      "status_code" = NULL,
      "response_body" = NULL,
      "created_at" = NOW(),
      "expires_at" = EXCLUDED."expires_at"
    WHERE "idempotency_keys"."expires_at" < NOW()
      OR ("idempotency_keys"."status_code" IS NULL
        AND "idempotency_keys"."created_at" < NOW() - make_interval(secs => ${ABANDONED_AFTER_SECONDS}::int))
    RETURNING "id"::text AS "id"`;
  return rows[0]?.id ?? null;
};

export const find = (userId: string, key: string): Promise<StoredKey | null> =>
  prisma.idempotencyKey.findUnique({
    where: { userId_key: { userId, key } },
    select: {
      id: true,
      requestHash: true,
      statusCode: true,
      responseBody: true,
    },
  });

export const complete = async (
  id: string,
  statusCode: number,
  responseBody: Prisma.InputJsonValue
): Promise<void> => {
  await prisma.idempotencyKey.update({
    where: { id },
    data: { statusCode, responseBody },
  });
};

export const release = async (id: string): Promise<void> => {
  await prisma.idempotencyKey.deleteMany({ where: { id } });
};

/**
 * Deletes expired keys when no other pod is already doing it, or returns null.
 * The advisory lock is held until the transaction ends.
 */
export const deleteExpired = (lockKey: string): Promise<number | null> =>
  withStatementTimeout(env.DB_LONG_STATEMENT_TIMEOUT_MS, async (tx) => {
    const [{ locked }] = await tx.$queryRaw<{ locked: boolean }[]>`
      SELECT pg_try_advisory_xact_lock(hashtext(${lockKey})) AS "locked"`;
    if (!locked) return null;
    return tx.$executeRaw`
      DELETE FROM "exampleo"."idempotency_keys" WHERE "expires_at" < NOW()`;
  });
