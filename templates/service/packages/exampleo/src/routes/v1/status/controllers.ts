import { SERVICE_SLUG } from "../../../definitions/tereoDeclaration.js";
import { VERSION } from "../../../utils/version.js";
import type { Request, Response } from "express";
import type { Status } from "@exampleo-io/sdk";

export const getStatus = (_req: Request, res: Response) => {
  const status: Status = { service: SERVICE_SLUG, version: VERSION };
  res.json(status);
};
