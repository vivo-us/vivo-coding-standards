import { etagOf, projectPath, type VersionedProject } from "./useProject";
import { toApiError, useExampleoApi, type ApiError } from "@/lib/api";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { projectKeys } from "./keys";
import type {
  CreateProjectInput,
  Project,
  UpdateProjectInput,
} from "@exampleo-io/sdk";

const rethrow = (err: unknown): never => {
  throw toApiError(err);
};

/** Keeps the answer of a write as the project's current version, and refreshes the lists. */
const useSaveAnswer = (projectId?: string) => {
  const queryClient = useQueryClient();
  return (project: Project, headers: Record<string, unknown>) => {
    queryClient.setQueryData<VersionedProject>(
      projectKeys.detail(projectId ?? project.id),
      { project, etag: etagOf(headers) }
    );
    void queryClient.invalidateQueries({ queryKey: projectKeys.lists() });
  };
};

export const useCreateProject = () => {
  const api = useExampleoApi();
  const save = useSaveAnswer();
  return useMutation<
    Project,
    ApiError,
    { input: CreateProjectInput; idempotencyKey: string }
  >({
    mutationFn: async ({ input, idempotencyKey }) => {
      // The same key on a retry: the server answers with the first project
      // instead of making a second.
      const res = await api
        .post<Project>("/v1/projects", input, {
          headers: { "Idempotency-Key": idempotencyKey },
        })
        .catch(rethrow);
      save(res.data, res.headers);
      return res.data;
    },
  });
};

export const useUpdateProject = (projectId: string) => {
  const api = useExampleoApi();
  const save = useSaveAnswer(projectId);
  return useMutation<
    Project,
    ApiError,
    { input: UpdateProjectInput; ifMatch?: string | null }
  >({
    mutationFn: async ({ input, ifMatch }) => {
      const res = await api
        .patch<Project>(projectPath(projectId), input, {
          headers: ifMatch ? { "If-Match": ifMatch } : {},
        })
        .catch(rethrow);
      save(res.data, res.headers);
      return res.data;
    },
  });
};

export const useSetArchived = (projectId: string) => {
  const api = useExampleoApi();
  const save = useSaveAnswer(projectId);
  return useMutation<Project, ApiError, { archived: boolean }>({
    mutationFn: async ({ archived }) => {
      const action = archived ? "archive" : "restore";
      const res = await api
        .post<Project>(`${projectPath(projectId)}/${action}`)
        .catch(rethrow);
      save(res.data, res.headers);
      return res.data;
    },
  });
};
