import { validateBody, validateParams } from "../../../../utils/validateReq.js";
import type { ProjectAction } from "../../../../utils/db/projectActivity.js";
import { ProjectParamsSchema, UpdateProjectSchema } from "./schemas.js";
import { publishProjectChanged } from "../../../../utils/realtime.js";
import { withTransaction } from "../../../../utils/transaction.js";
import { formatProject } from "../../../../utils/transformers.js";
import { assertIfMatch, etagOf } from "../../../../utils/etag.js";
import type { Prisma } from "../../../../utils/db/prisma.js";
import { NotFoundError } from "../../../../utils/errors.js";
import { audit, emit } from "../../../../utils/outbox.js";
import { callerOf } from "../../../../middleware/auth.js";
import { seal } from "../../../../utils/encryption.js";
import { AuditLogServiceClient } from "@tereo-io/sdk";
import { apiTokenContext } from "../controllers.js";
import type { Request, Response } from "express";
import db from "../../../../utils/db/index.js";
import {
  getProjectCached,
  invalidateProject,
} from "../../../../utils/projectCache.js";

type ProjectRow = Awaited<ReturnType<typeof db.projects.update>>;

const send = (res: Response, project: ProjectRow) => {
  const representation = formatProject(project);
  res.setHeader("ETag", etagOf(representation));
  res.json(representation);
};

/**
 * The project, locked for the rest of the transaction and checked against
 * the request's If-Match: a 404 for another organization's, a 412 when the
 * caller's copy is stale.
 */
const lockForWrite = async (
  req: Request,
  projectId: string,
  tx: Prisma.TransactionClient
): Promise<ProjectRow> => {
  const existing = await db.projects.lockInOrganization(
    projectId,
    callerOf(req).organizationId,
    tx
  );
  if (!existing) throw new NotFoundError("Project not found");
  assertIfMatch(req.header("If-Match"), etagOf(formatProject(existing)));
  return existing;
};

export const getProject = async (req: Request, res: Response) => {
  const { projectId } = validateParams(ProjectParamsSchema, req);
  const project = await getProjectCached(
    projectId,
    callerOf(req).organizationId
  );
  if (!project) throw new NotFoundError("Project not found");
  send(res, project);
};

export const updateProject = async (req: Request, res: Response) => {
  const caller = callerOf(req);
  const { projectId } = validateParams(ProjectParamsSchema, req);
  const { apiToken, ...changes } = validateBody(UpdateProjectSchema, req);

  const project = await withTransaction(async (tx) => {
    const existing = await lockForWrite(req, projectId, tx);
    const updated = await db.projects.update(
      projectId,
      {
        ...changes,
        ...(apiToken !== undefined
          ? {
              apiTokenSealed:
                apiToken === null
                  ? null
                  : seal(apiToken, apiTokenContext(projectId)),
            }
          : {}),
      },
      caller.userId,
      tx
    );
    await db.projectActivity.record(tx, {
      projectId,
      userId: caller.userId,
      action: "updated",
    });
    const before = formatProject(existing);
    const after = formatProject(updated);
    await audit(tx, {
      userId: caller.userId,
      organizationId: caller.organizationId,
      action: "UPDATE",
      entityType: "Project",
      entityId: updated.id,
      entityName: updated.name,
      changes: AuditLogServiceClient.computeChanges(
        {
          name: before.name,
          description: before.description,
          homepageUrl: before.homepageUrl,
          hasApiToken: before.hasApiToken,
        },
        {
          name: after.name,
          description: after.description,
          homepageUrl: after.homepageUrl,
          hasApiToken: after.hasApiToken,
        }
      ),
    });
    await emit(tx, {
      organizationId: caller.organizationId,
      eventType: "exampleo.project.updated",
      entityType: "Project",
      entityId: updated.id,
      data: { ...after },
    });
    await publishProjectChanged(tx, updated);
    return updated;
  });

  await invalidateProject(project.id);
  send(res, project);
};

const changeArchiveState =
  (to: Extract<ProjectAction, "archived" | "restored">) =>
  async (req: Request, res: Response) => {
    const caller = callerOf(req);
    const { projectId } = validateParams(ProjectParamsSchema, req);

    const project = await withTransaction(async (tx) => {
      await lockForWrite(req, projectId, tx);
      const changed =
        to === "archived"
          ? await db.projects.archive(projectId, caller.userId, tx)
          : await db.projects.restore(projectId, caller.userId, tx);
      await db.projectActivity.record(tx, {
        projectId,
        userId: caller.userId,
        action: to,
      });
      await audit(tx, {
        userId: caller.userId,
        organizationId: caller.organizationId,
        action: to === "archived" ? "ARCHIVE" : "RESTORE",
        entityType: "Project",
        entityId: changed.id,
        entityName: changed.name,
      });
      await emit(tx, {
        organizationId: caller.organizationId,
        eventType: `exampleo.project.${to}`,
        entityType: "Project",
        entityId: changed.id,
        data: { ...formatProject(changed) },
      });
      await publishProjectChanged(tx, changed);
      return changed;
    });

    await invalidateProject(project.id);
    send(res, project);
  };

export const archiveProject = changeArchiveState("archived");
export const restoreProject = changeArchiveState("restored");
