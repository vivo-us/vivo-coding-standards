import { PrismaClient } from "../../../prisma/generated/client/index.js";
import type { Prisma } from "../../../prisma/generated/client/index.js";
import { PrismaPg } from "@prisma/adapter-pg";
import env from "../../env.js";
import { Pool } from "pg";

// Raw SQL compares `timestamp without time zone` columns, which hold UTC,
// with NOW(): the session is pinned to UTC whatever the server's default.
// The statement timeout bounds every query; known-long work raises it with
// withStatementTimeout.
const pool = new Pool({
  connectionString: env.DATABASE_URL,
  options: `-c timezone=UTC -c statement_timeout=${env.DB_STATEMENT_TIMEOUT_MS}`,
  max: env.DB_POOL_MAX,
});

export const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

export const disconnectDatabase = async (): Promise<void> => {
  await prisma.$disconnect();
  await pool.end();
};

export type { Prisma };

/** Runs `fn` in a transaction whose statements may each take up to `timeoutMs`. */
export const withStatementTimeout = <T>(
  timeoutMs: number,
  fn: (tx: Prisma.TransactionClient) => Promise<T>
): Promise<T> =>
  prisma.$transaction(async (tx) => {
    // SET takes no parameters; the value is an integer.
    await tx.$executeRawUnsafe(
      `SET LOCAL statement_timeout = ${Math.trunc(timeoutMs)}`
    );
    return fn(tx);
  });
