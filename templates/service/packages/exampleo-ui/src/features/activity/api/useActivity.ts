import type { ProjectActivity } from "@exampleo-io/sdk";
import { useCursorList } from "@/hooks/useCursorList";

export const activityKeys = {
  project: (projectId: string) => ["activity", projectId] as const,
};

/** Who changed a project and how, newest first, a page at a time. */
export const useActivity = (projectId: string) =>
  useCursorList<ProjectActivity>({
    queryKey: activityKeys.project(projectId),
    path: `/v1/projects/${encodeURIComponent(projectId)}/activity`,
  });
