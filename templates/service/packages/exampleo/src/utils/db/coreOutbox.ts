import { withStatementTimeout } from "./prisma.js";
import env from "../../env.js";

// The SDK keeps a dead-lettered row for replay; past the retention it is only
// evidence of an old failure, already in the logs.
export const deleteDeadLettered = (olderThanDays: number) =>
  withStatementTimeout(
    env.DB_LONG_STATEMENT_TIMEOUT_MS,
    (tx) => tx.$executeRaw`
      DELETE FROM "core"."core_outbox"
      WHERE "dead_lettered_at" < NOW() - make_interval(days => ${olderThanDays}::int)`
  );
