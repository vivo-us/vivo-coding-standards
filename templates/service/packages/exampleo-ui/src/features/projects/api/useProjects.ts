import { useInfiniteCursor } from "@kosmeo-ui/react";
import type { Project } from "@exampleo-io/sdk";
import { useExampleoApi } from "@/lib/api";
import { projectKeys } from "./keys";

/**
 * The organization's projects, a page at a time, in the sort and filters
 * InfiniteScroll's menu sends. The key sits under `projectKeys.lists()`, so a
 * change invalidates it by prefix.
 */
export const useProjects = () => {
  const api = useExampleoApi();
  return useInfiniteCursor<Project>({
    axiosInstance: api,
    endpoint: "/v1/projects",
    queryKey: [...projectKeys.lists()],
  });
};
