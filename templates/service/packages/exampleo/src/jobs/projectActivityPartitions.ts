import { maintainPartitions, type PartitionRun } from "../utils/partitions.js";
import { logger } from "../utils/logger.js";
import env from "../env.js";

export const runProjectActivityPartitions = async (
  now: Date = new Date()
): Promise<PartitionRun | null> => {
  const run = await maintainPartitions(
    now,
    env.PROJECT_ACTIVITY_RETENTION_MONTHS,
    { wait: false }
  );
  if (run && (run.created.length > 0 || run.dropped.length > 0)) {
    logger.info(run, "Project activity partitions maintained");
  }
  return run;
};
