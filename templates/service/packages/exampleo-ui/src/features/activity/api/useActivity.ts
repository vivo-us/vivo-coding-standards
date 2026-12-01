import type { ProjectActivity } from "@exampleo-io/sdk";
import { useInfiniteCursor } from "@kosmeo-ui/react";
import { useExampleoApi } from "@/lib/api";

export const activityKeys = {
  project: (projectId: string) => ["activity", projectId] as const,
};

/** Who changed a project and how, newest first, a page at a time. */
export const useActivity = (projectId: string) => {
  const api = useExampleoApi();
  return useInfiniteCursor<ProjectActivity>({
    axiosInstance: api,
    endpoint: `/v1/projects/${encodeURIComponent(projectId)}/activity`,
    queryKey: [...activityKeys.project(projectId)],
  });
};
