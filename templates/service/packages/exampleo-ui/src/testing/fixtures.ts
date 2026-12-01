import type { Page, Project, ProjectActivity } from "@exampleo-io/sdk";
import { USER } from "./tereo";

let n = 0;

export const project = (overrides: Partial<Project> = {}): Project => {
  n++;
  return {
    id: `0193b000-0000-7000-8000-${String(n).padStart(12, "0")}`,
    organizationId: USER.organizationId,
    name: `Project ${n}`,
    description: null,
    homepageUrl: null,
    homepageStatus: null,
    homepageCheckedAt: null,
    hasApiToken: false,
    archivedAt: null,
    createdAt: "2026-11-01T10:00:00.000Z",
    updatedAt: "2026-11-02T10:00:00.000Z",
    createdBy: USER.id,
    updatedBy: USER.id,
    ...overrides,
  };
};

export const activity = (
  overrides: Partial<ProjectActivity> = {}
): ProjectActivity => {
  n++;
  return {
    id: `0193c000-0000-7000-8000-${String(n).padStart(12, "0")}`,
    projectId: "0193b000-0000-7000-8000-000000000001",
    userId: USER.id,
    action: "updated",
    createdAt: "2026-11-02T10:00:00.000Z",
    ...overrides,
  };
};

export const page = <T>(
  data: T[],
  nextCursor: string | null = null
): Page<T> => ({
  data,
  hasMore: nextCursor !== null,
  limit: 25,
  nextCursor,
  prevCursor: null,
});
