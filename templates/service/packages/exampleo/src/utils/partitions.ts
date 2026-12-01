import { withStatementTimeout } from "./db/prisma.js";
import db from "./db/index.js";
import env from "../env.js";

export const PARTITION_LOCK = "exampleo:project-activity-partitions";
export const MONTHS_AHEAD = 3;

/** The first instant of `date`'s month, UTC. Bounds and names are UTC months. */
export const monthStart = (date: Date, offset = 0): Date =>
  new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + offset, 1));

const day = (d: Date) => d.toISOString().slice(0, 10);

export const partitionName = (month: Date): string =>
  `project_activity_${day(month).slice(0, 7).replace("-", "_")}`;

export interface PartitionRun {
  created: string[];
  dropped: string[];
}

/**
 * Creates the partitions from this month through MONTHS_AHEAD ahead and drops
 * those that ended `retentionMonths` or more before this month. One pod at a
 * time: with `wait` false a run another pod holds the lock for is skipped (null).
 */
export const maintainPartitions = (
  now: Date,
  retentionMonths: number,
  { wait }: { wait: boolean }
): Promise<PartitionRun | null> =>
  withStatementTimeout(env.DB_LONG_STATEMENT_TIMEOUT_MS, async (tx) => {
    if (wait) {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${PARTITION_LOCK}))`;
    } else {
      const [{ locked }] = await tx.$queryRaw<{ locked: boolean }[]>`
        SELECT pg_try_advisory_xact_lock(hashtext(${PARTITION_LOCK})) AS "locked"`;
      if (!locked) return null;
    }
    const existing = await db.projectActivity.listPartitions(tx);
    const names = new Set(existing.map((p) => p.name));
    const created: string[] = [];
    for (let i = 0; i <= MONTHS_AHEAD; i++) {
      const from = monthStart(now, i);
      const name = partitionName(from);
      if (names.has(name)) continue;
      await db.projectActivity.createPartition(
        tx,
        name,
        day(from),
        day(monthStart(now, i + 1))
      );
      created.push(name);
    }
    const cutoff = monthStart(now, -retentionMonths).getTime();
    const dropped: string[] = [];
    for (const p of existing) {
      if (p.to.getTime() > cutoff) continue;
      await db.projectActivity.dropPartition(tx, p.name);
      dropped.push(p.name);
    }
    return { created, dropped };
  });
