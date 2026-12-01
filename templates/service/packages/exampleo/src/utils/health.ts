import { isDraining } from "./lifecycle.js";
import { prisma } from "./db/prisma.js";
import { redis } from "./redis.js";

const PROBE_TIMEOUT_MS = 1000;

// A dependency that hangs counts as down.
const answers = async (probe: () => Promise<unknown>): Promise<boolean> => {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<false>((resolve) => {
    timer = setTimeout(() => resolve(false), PROBE_TIMEOUT_MS);
  });
  try {
    return await Promise.race([probe().then(() => true), timeout]);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
};

export interface Readiness {
  status: "ok" | "degraded" | "draining";
  postgres: "ok" | "fail";
  redis: "ok" | "fail";
}

export const checkReadiness = async (): Promise<Readiness> => {
  const [postgres, redisOk] = await Promise.all([
    answers(() => prisma.$queryRaw`SELECT 1`),
    answers(() => redis.ping()),
  ]);
  const status = isDraining()
    ? "draining"
    : postgres && redisOk
      ? "ok"
      : "degraded";
  return {
    status,
    postgres: postgres ? "ok" : "fail",
    redis: redisOk ? "ok" : "fail",
  };
};

export const readinessStatusCode = (readiness: Readiness): number =>
  readiness.status === "ok" ? 200 : 503;
