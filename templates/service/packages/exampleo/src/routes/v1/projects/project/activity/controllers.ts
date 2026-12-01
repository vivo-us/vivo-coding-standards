import { decodeCursor, encodeCursor } from "../../../../../utils/cursor.js";
import { formatActivity } from "../../../../../utils/transformers.js";
import { NotFoundError } from "../../../../../utils/errors.js";
import { callerOf } from "../../../../../middleware/auth.js";
import { ListActivityQuerySchema } from "./schemas.js";
import { ProjectParamsSchema } from "../schemas.js";
import db from "../../../../../utils/db/index.js";
import type { Request, Response } from "express";
import {
  validateParams,
  validateQuery,
} from "../../../../../utils/validateReq.js";

export const listActivity = async (req: Request, res: Response) => {
  const { projectId } = validateParams(ProjectParamsSchema, req);
  const query = validateQuery(ListActivityQuerySchema, req);
  const project = await db.projects.findInOrganization(
    projectId,
    callerOf(req).organizationId
  );
  if (!project) throw new NotFoundError("Project not found");
  const { rows, hasMore } = await db.projectActivity.listForProject({
    projectId,
    limit: query.limit,
    before: query.cursor ? decodeCursor(query.cursor) : undefined,
  });
  res.json({
    data: rows.map(formatActivity),
    hasMore,
    limit: query.limit,
    nextCursor: hasMore ? encodeCursor(rows[rows.length - 1].id) : null,
  });
};
