import { invalidate, onInvalidate } from "./cacheBroadcast.js";
import { BoundedCache } from "./boundedCache.js";
import db from "./db/index.js";

const CACHE = "projects";

type ProjectRow = NonNullable<
  Awaited<ReturnType<typeof db.projects.findInOrganization>>
>;

// Reads by id are most of the traffic. A stale copy would hand out an old
// ETag and archive state, so every change is broadcast to every pod.
const cache = new BoundedCache<ProjectRow>(10_000, 30_000);

onInvalidate(CACHE, (projectId) => cache.delete(projectId));

export const getProjectCached = async (
  projectId: string,
  organizationId: string
): Promise<ProjectRow | null> => {
  const cached = cache.get(projectId);
  if (cached) return cached.organizationId === organizationId ? cached : null;
  const project = await db.projects.findInOrganization(
    projectId,
    organizationId
  );
  if (project) cache.set(projectId, project);
  return project;
};

/** Call once the change has committed. */
export const invalidateProject = (projectId: string): Promise<void> =>
  invalidate(CACHE, projectId);

export const cachedProjectCount = (): number => cache.size;
export const isProjectCached = (projectId: string): boolean =>
  cache.get(projectId) !== undefined;
