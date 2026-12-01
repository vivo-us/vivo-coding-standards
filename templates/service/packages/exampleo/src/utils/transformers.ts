import type { Project, ProjectActivity } from "@exampleo-io/sdk";

interface ProjectRow {
  id: string;
  organizationId: string;
  name: string;
  description: string | null;
  homepageUrl: string | null;
  homepageStatus: string | null;
  homepageCheckedAt: Date | null;
  apiTokenSealed: string | null;
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string;
  updatedBy: string;
}

// The sealed token never leaves the server; callers learn only that one is set.
export const formatProject = (row: ProjectRow): Project => ({
  id: row.id,
  organizationId: row.organizationId,
  name: row.name,
  description: row.description,
  homepageUrl: row.homepageUrl,
  homepageStatus: row.homepageStatus as Project["homepageStatus"],
  homepageCheckedAt: row.homepageCheckedAt?.toISOString() ?? null,
  hasApiToken: row.apiTokenSealed !== null,
  archivedAt: row.archivedAt?.toISOString() ?? null,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
  createdBy: row.createdBy,
  updatedBy: row.updatedBy,
});

export const formatActivity = (row: {
  id: string;
  projectId: string;
  userId: string;
  action: string;
  createdAt: Date;
}): ProjectActivity => ({
  id: row.id,
  projectId: row.projectId,
  userId: row.userId,
  action: row.action as ProjectActivity["action"],
  createdAt: row.createdAt.toISOString(),
});
