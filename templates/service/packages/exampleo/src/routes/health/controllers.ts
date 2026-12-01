import { checkReadiness, readinessStatusCode } from "../../utils/health.js";
import type { Request, Response } from "express";

// Only whether the process answers: a restart cannot fix a database outage.
export const getLiveness = (_req: Request, res: Response) => {
  res.json({ status: "ok" });
};

export const getReadiness = (_req: Request, res: Response) => {
  const readiness = checkReadiness();
  res.status(readinessStatusCode(readiness)).json(readiness);
};
