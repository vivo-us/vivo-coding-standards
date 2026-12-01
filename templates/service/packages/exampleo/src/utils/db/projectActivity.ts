import type { Prisma } from "./prisma.js";
import { prisma } from "./prisma.js";

export type ProjectAction = "created" | "updated" | "archived" | "restored";

export const record = async (
  tx: Prisma.TransactionClient,
  entry: { projectId: string; userId: string; action: ProjectAction }
): Promise<void> => {
  await tx.projectActivity.create({ data: entry });
};

export const listForProject = async (options: {
  projectId: string;
  limit: number;
  before?: string;
}) => {
  const rows = await prisma.projectActivity.findMany({
    where: {
      ...(options.before ? { id: { lt: options.before } } : {}),
      projectId: options.projectId,
    },
    orderBy: { id: "desc" },
    take: options.limit + 1,
  });
  const hasMore = rows.length > options.limit;
  return { rows: hasMore ? rows.slice(0, options.limit) : rows, hasMore };
};

export interface Partition {
  name: string;
  /** The partition's upper bound (exclusive). */
  to: Date;
}

export const listPartitions = (tx: Prisma.TransactionClient) =>
  tx.$queryRaw<Partition[]>`
    SELECT c.relname AS "name",
      (regexp_match(pg_get_expr(c.relpartbound, c.oid), 'TO \\(''([^'']+)''\\)'))[1]::timestamp AS "to"
    FROM pg_inherits i
    JOIN pg_class c ON c.oid = i.inhrelid
    JOIN pg_class p ON p.oid = i.inhparent
    JOIN pg_namespace n ON n.oid = p.relnamespace
    WHERE n.nspname = 'exampleo' AND p.relname = 'project_activity'`;

// Identifiers can't be parameters; names and bounds are built from dates only.
export const createPartition = (
  tx: Prisma.TransactionClient,
  name: string,
  from: string,
  to: string
) =>
  tx.$executeRawUnsafe(
    `CREATE TABLE IF NOT EXISTS "exampleo"."${name}" PARTITION OF "exampleo"."project_activity" FOR VALUES FROM ('${from}') TO ('${to}')`
  );

export const dropPartition = (tx: Prisma.TransactionClient, name: string) =>
  tx.$executeRawUnsafe(`DROP TABLE IF EXISTS "exampleo"."${name}"`);
