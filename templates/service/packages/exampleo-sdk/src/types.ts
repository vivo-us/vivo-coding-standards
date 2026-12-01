export interface Project {
  id: string;
  organizationId: string;
  name: string;
  description: string | null;
  homepageUrl: string | null;
  /** The latest check of `homepageUrl`; null until one has run. */
  homepageStatus: "reachable" | "unreachable" | "blocked" | null;
  homepageCheckedAt: string | null;
  /** Whether an API token is stored; the token itself is never returned. */
  hasApiToken: boolean;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  updatedBy: string;
}

export interface Page<T> {
  data: T[];
  hasMore: boolean;
  limit: number;
  nextCursor: string | null;
}

export type SortDir = "asc" | "desc";

export interface ListProjectsOptions {
  /** 1 to 200; 50 by default. */
  limit?: number;
  /** The `nextCursor` of the previous page, read with the same sort. */
  cursor?: string;
  /** `createdAt` by default. */
  sort?: "createdAt" | "name";
  /** `desc` by default. */
  sortDir?: SortDir;
  includeArchived?: boolean;
}

export interface CreateProjectInput {
  name: string;
  description?: string | null;
  homepageUrl?: string | null;
  /** Stored encrypted; write-only. */
  apiToken?: string | null;
}

export interface UpdateProjectInput {
  name?: string;
  description?: string | null;
  homepageUrl?: string | null;
  /** Replaces the stored token; null removes it. */
  apiToken?: string | null;
}

export interface ProjectActivity {
  id: string;
  projectId: string;
  /** The Tereo user who acted. */
  userId: string;
  action: "created" | "updated" | "archived" | "restored";
  createdAt: string;
}

export interface ListActivityOptions {
  /** 1 to 200; 50 by default. */
  limit?: number;
  /** The `nextCursor` of the previous page, read with the same sort. */
  cursor?: string;
  sort?: "createdAt";
  /** `desc` (newest first) by default. */
  sortDir?: SortDir;
}

export interface WriteOptions {
  /** The ETag the change was based on; a stale one is refused with 412. */
  ifMatch?: string;
  /** Makes a retry of this call return the first call's result. */
  idempotencyKey?: string;
}

/** The caller, as `GET /v1/me` answers. */
export interface Me {
  /** The Tereo user: a person, or the service account a client acts as. */
  id: string;
  name: string | null;
  email: string | null;
  organizationId: string;
  /** Exampleo's permissions the caller holds, each one the hierarchy implies included. */
  permissions: string[];
}

export interface Status {
  service: string;
  version: string;
}
