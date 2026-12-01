// @module-tag int
// @module-tag projects
// @module-tag job
import { prisma } from "../../utils/db/prisma.js";
import { describe, expect, it } from "vitest";
import {
  maintainPartitions,
  monthStart,
  partitionName,
} from "../../utils/partitions.js";

const partitions = async () =>
  (
    await prisma.$queryRaw<{ name: string }[]>`
      SELECT c.relname AS "name" FROM pg_inherits i
      JOIN pg_class c ON c.oid = i.inhrelid
      JOIN pg_class p ON p.oid = i.inhparent
      WHERE p.relname = 'project_activity'`
  ).map((p) => p.name);

describe("maintainPartitions", () => {
  it("keeps this month and the next three", async () => {
    await maintainPartitions(new Date(), 12, { wait: true });
    const names = await partitions();
    for (const offset of [0, 1, 2, 3]) {
      expect(names).toContain(partitionName(monthStart(new Date(), offset)));
    }
  });

  it("drops a partition past the retention", async () => {
    await prisma.$executeRawUnsafe(
      `CREATE TABLE IF NOT EXISTS "exampleo"."project_activity_2001_01" PARTITION OF "exampleo"."project_activity" FOR VALUES FROM ('2001-01-01') TO ('2001-02-01')`
    );
    const run = await maintainPartitions(new Date(), 12, { wait: true });
    expect(run?.dropped).toContain("project_activity_2001_01");
    expect(await partitions()).not.toContain("project_activity_2001_01");
  });
});
