import { CreateProjectSchema, ListProjectsQuerySchema } from "./schemas.js";
import { validateBody, validateQuery } from "../../../utils/validateReq.js";
import { decodeCursor, encodeCursor } from "../../../utils/cursor.js";
import { publishProjectChanged } from "../../../utils/realtime.js";
import { withTransaction } from "../../../utils/transaction.js";
import { formatProject } from "../../../utils/transformers.js";
import { audit, emit } from "../../../utils/outbox.js";
import { callerOf } from "../../../middleware/auth.js";
import { seal } from "../../../utils/encryption.js";
import type { Request, Response } from "express";
import { etagOf } from "../../../utils/etag.js";
import db from "../../../utils/db/index.js";

export const apiTokenContext = (projectId: string) =>
  `project:${projectId}:apiToken`;

export const listProjects = async (req: Request, res: Response) => {
  const caller = callerOf(req);
  const query = validateQuery(ListProjectsQuerySchema, req);
  const { rows, hasMore } = await db.projects.list({
    organizationId: caller.organizationId,
    limit: query.limit,
    after: query.cursor ? decodeCursor(query.cursor) : undefined,
    direction: query.sortDir,
    includeArchived: query.includeArchived,
  });
  res.json({
    data: rows.map(formatProject),
    hasMore,
    limit: query.limit,
    nextCursor: hasMore ? encodeCursor(rows[rows.length - 1].id) : null,
  });
};

export const createProject = async (req: Request, res: Response) => {
  const caller = callerOf(req);
  const { apiToken, ...body } = validateBody(CreateProjectSchema, req);

  const project = await withTransaction(async (tx) => {
    let created = await db.projects.create(
      {
        organizationId: caller.organizationId,
        ...body,
        createdBy: caller.userId,
      },
      tx
    );
    // Sealed once the id exists: the id is bound into the ciphertext.
    if (apiToken !== null) {
      created = await db.projects.update(
        created.id,
        { apiTokenSealed: seal(apiToken, apiTokenContext(created.id)) },
        caller.userId,
        tx
      );
    }
    await db.projectActivity.record(tx, {
      projectId: created.id,
      userId: caller.userId,
      action: "created",
    });
    await audit(tx, {
      userId: caller.userId,
      organizationId: caller.organizationId,
      action: "CREATE",
      entityType: "Project",
      entityId: created.id,
      entityName: created.name,
    });
    await emit(tx, {
      organizationId: caller.organizationId,
      eventType: "exampleo.project.created",
      entityType: "Project",
      entityId: created.id,
      data: { ...formatProject(created) },
    });
    await publishProjectChanged(tx, created);
    return created;
  });

  const representation = formatProject(project);
  res.setHeader("ETag", etagOf(representation));
  res.status(201).json(representation);
};
