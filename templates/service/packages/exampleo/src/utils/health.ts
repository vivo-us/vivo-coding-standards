import { isDraining, isStarted } from "./lifecycle.js";

export interface Readiness {
  status: "ok" | "starting" | "draining";
}

// Postgres and Redis are deliberately not checked: an outage of either would
// fail every pod's readiness at once and leave nothing serving. Requests that
// need them answer 503 instead (utils/errors.ts).
export const checkReadiness = (): Readiness => ({
  status: isDraining() ? "draining" : isStarted() ? "ok" : "starting",
});

export const readinessStatusCode = (readiness: Readiness): number =>
  readiness.status === "ok" ? 200 : 503;
