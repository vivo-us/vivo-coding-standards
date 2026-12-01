import { useCursorList } from "@/hooks/useCursorList";
import type { Project } from "@exampleo-io/sdk";
import { projectKeys } from "./keys";

/** The organization's projects, newest first, a page at a time. */
export const useProjects = ({ includeArchived = false } = {}) =>
  useCursorList<Project>({
    queryKey: projectKeys.lists(),
    path: "/v1/projects",
    params: { includeArchived: includeArchived || undefined },
  });
