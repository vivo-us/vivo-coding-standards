import { validateBody, validateQuery } from "../../../utils/validateReq.js";
import { publishProjectChanged } from "../../../utils/realtime.js";
import { withTransaction } from "../../../utils/transaction.js";
import { formatProject } from "../../../utils/transformers.js";
import { audit, emit } from "../../../utils/outbox.js";
import { callerOf } from "../../../middleware/auth.js";
import { seal } from "../../../utils/encryption.js";
import type { Request, Response } from "express";
import { etagOf } from "../../../utils/etag.js";
import db from "../../../utils/db/index.js";
import {
  CreateProjectSchema,
  ListProjectsQuerySchema,
  projectsList,
} from "./schemas.js";

export const apiTokenContext = (projectId: string) =>
  `project:${projectId}:apiToken`;

export const listProjects = async (req: Request, res: Response) => {
  const caller = callerOf(req);
  const query = validateQuery(ListProjectsQuerySchema, req);
  const scope = {
    organizationId: caller.organizationId,
    includeArchived: query.includeArchived,
    window: projectsList.window(req, query),
  };
  const [rows, total] = await Promise.all([
    db.projects.list(scope),
    query.includeTotal ? db.projects.count(scope) : undefined,
  ]);
  res.json(projectsList.page(req, query, rows, formatProject, total));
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
