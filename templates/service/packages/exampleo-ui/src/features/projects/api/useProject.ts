import { toApiError, useExampleoApi, type ApiError } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";
import type { Project } from "@exampleo-io/sdk";
import { projectKeys } from "./keys";

/** A project with the ETag it was read at, which an edit sends back as `If-Match`. */
export interface VersionedProject {
  project: Project;
  etag: string | null;
}

export const projectPath = (projectId: string) =>
  `/v1/projects/${encodeURIComponent(projectId)}`;

export const etagOf = (headers: Record<string, unknown>): string | null =>
  typeof headers.etag === "string" ? headers.etag : null;

export const useProject = (projectId: string) => {
  const api = useExampleoApi();
  return useQuery<VersionedProject, ApiError>({
    queryKey: projectKeys.detail(projectId),
    queryFn: async ({ signal }) => {
      try {
        const res = await api.get<Project>(projectPath(projectId), { signal });
        return { project: res.data, etag: etagOf(res.headers) };
      } catch (err) {
        throw toApiError(err);
      }
    },
    // A missing project stays missing; retrying only delays the answer.
    retry: (count, error) => error.status !== 404 && count < 1,
  });
};
