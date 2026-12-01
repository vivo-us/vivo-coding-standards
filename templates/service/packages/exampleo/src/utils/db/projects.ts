import type { ListWindow } from "../cursor.js";
import { ConflictError } from "../errors.js";
import type { Prisma } from "./prisma.js";
import { prisma } from "./prisma.js";

type Client = Prisma.TransactionClient;

export interface ProjectChanges {
  name?: string;
  description?: string | null;
  homepageUrl?: string | null;
  apiTokenSealed?: string | null;
}

export const findInOrganization = (
  id: string,
  organizationId: string,
  tx?: Client
) => (tx ?? prisma).project.findFirst({ where: { id, organizationId } });

/**
 * The project, its row locked until the transaction ends, so a precondition
 * checked against it still holds when the write lands.
 */
export const lockInOrganization = async (
  id: string,
  organizationId: string,
  tx: Client
) => {
  const rows = await tx.$queryRaw<{ id: string }[]>`
    SELECT "id"::text FROM "exampleo"."projects"
    WHERE "id" = ${id}::uuid AND "organization_id" = ${organizationId}::uuid
    FOR UPDATE`;
  if (rows.length === 0) return null;
  return tx.project.findUniqueOrThrow({ where: { id } });
};

export const list = (options: {
  organizationId: string;
  includeArchived: boolean;
  /** From the list's `window` (utils/cursor.ts). */
  window: ListWindow;
}) =>
  prisma.project.findMany({
    // Organization and archive filters come last so nothing overrides them.
    where: {
      ...(options.window.where as Prisma.ProjectWhereInput),
      organizationId: options.organizationId,
      ...(options.includeArchived ? {} : { archivedAt: null }),
    },
    orderBy: options.window.orderBy as Prisma.ProjectOrderByWithRelationInput[],
    take: options.window.take,
  });

/** How many projects the list's filters match, across every page. */
export const count = (options: {
  organizationId: string;
  includeArchived: boolean;
  window: ListWindow;
}) =>
  prisma.project.count({
    where: {
      ...(options.window.countWhere as Prisma.ProjectWhereInput),
      organizationId: options.organizationId,
      ...(options.includeArchived ? {} : { archivedAt: null }),
    },
  });

export const create = (
  data: {
    organizationId: string;
    name: string;
    description: string | null;
    homepageUrl: string | null;
    createdBy: string;
  },
  tx?: Client
) =>
  (tx ?? prisma).project.create({
    data: { ...data, updatedBy: data.createdBy },
  });

// The archivedAt condition makes a change to a project archived concurrently
// fail instead of landing.
export const update = async (
  id: string,
  changes: ProjectChanges,
  updatedBy: string,
  tx?: Client
) => {
  const client = tx ?? prisma;
  const homepageChanged = changes.homepageUrl !== undefined;
  const result = await client.project.updateMany({
    where: { id, archivedAt: null },
    data: {
      ...changes,
      ...(homepageChanged
        ? { homepageStatus: null, homepageCheckedAt: null }
        : {}),
      updatedBy,
    },
  });
  if (result.count === 0) {
    throw new ConflictError("Project is archived", "resource_archived");
  }
  return client.project.findUniqueOrThrow({ where: { id } });
};

export const archive = async (id: string, updatedBy: string, tx?: Client) => {
  const client = tx ?? prisma;
  const result = await client.project.updateMany({
    where: { id, archivedAt: null },
    data: { archivedAt: new Date(), updatedBy },
  });
  if (result.count === 0) {
    throw new ConflictError("Project is already archived", "already_archived");
  }
  return client.project.findUniqueOrThrow({ where: { id } });
};

export const restore = async (id: string, updatedBy: string, tx?: Client) => {
  const client = tx ?? prisma;
  const result = await client.project.updateMany({
    where: { id, archivedAt: { not: null } },
    data: { archivedAt: null, updatedBy },
  });
  if (result.count === 0) {
    throw new ConflictError("Project is not archived", "not_archived");
  }
  return client.project.findUniqueOrThrow({ where: { id } });
};

/**
 * Claims projects whose homepage is due a check by stamping them now, so
 * other workers skip them; SKIP LOCKED keeps workers from waiting on each other.
 */
export const claimHomepageChecks = (recheckHours: number, limit: number) =>
  prisma.$queryRaw<{ id: string; homepageUrl: string }[]>`
    UPDATE "exampleo"."projects"
    SET "homepage_checked_at" = NOW()
    WHERE "id" IN (
      SELECT "id" FROM "exampleo"."projects"
      WHERE "homepage_url" IS NOT NULL
        AND "archived_at" IS NULL
        AND ("homepage_checked_at" IS NULL
          OR "homepage_checked_at" < NOW() - make_interval(hours => ${recheckHours}::int))
      ORDER BY "homepage_checked_at" NULLS FIRST
      LIMIT ${limit}
      FOR UPDATE SKIP LOCKED
    )
    RETURNING "id"::text AS "id", "homepage_url" AS "homepageUrl"`;

// Only while the URL is the one checked: a change since resets the status.
export const recordHomepageStatus = async (
  id: string,
  homepageUrl: string,
  status: "reachable" | "unreachable" | "blocked"
): Promise<void> => {
  await prisma.$executeRaw`
    UPDATE "exampleo"."projects" SET "homepage_status" = ${status}
    WHERE "id" = ${id}::uuid AND "homepage_url" = ${homepageUrl}`;
};
