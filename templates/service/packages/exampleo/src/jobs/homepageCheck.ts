import { BlockedUrlError, safeHeadStatus } from "../utils/ssrfGuard.js";
import { logger } from "../utils/logger.js";
import db from "../utils/db/index.js";
import env from "../env.js";

const BATCH_SIZE = 20;

/** Checks the homepages due a check; returns how many it checked. */
export const runHomepageCheck = async (): Promise<number> => {
  const due = await db.projects.claimHomepageChecks(
    env.HOMEPAGE_RECHECK_HOURS,
    BATCH_SIZE
  );
  // Outside any transaction: the claim has already committed.
  for (const { id, homepageUrl } of due) {
    let status: "reachable" | "unreachable" | "blocked";
    try {
      const code = await safeHeadStatus(homepageUrl);
      status = code < 500 ? "reachable" : "unreachable";
    } catch (err) {
      status = err instanceof BlockedUrlError ? "blocked" : "unreachable";
      logger.debug({ err, projectId: id }, "Homepage check failed");
    }
    await db.projects.recordHomepageStatus(id, homepageUrl, status);
  }
  return due.length;
};
