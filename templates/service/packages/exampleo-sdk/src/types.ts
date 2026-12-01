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
  /** Whether a page follows this one. */
  hasMore: boolean;
  limit: number;
  /** Reads the page after this one; null on the last page. */
  nextCursor: string | null;
  /** Reads the page before this one; null on the first page. */
  prevCursor: string | null;
  /** The rows the filters match across every page, on lists that give it when asked. */
  total?: number;
}

export type SortDir = "asc" | "desc";

/**
 * List filters, sent as `filter[<key>]`: `{ name: "Ann" }`, an operator in
 * `<field>_op` (`{ name: "an", name_op: "contains" }`), a list for `in` as
 * comma-separated values, and a range in the key (`{ createdAt_gte: iso }`).
 * Each list's filters and operators are in its API reference.
 */
export type ListFilter = Record<string, string | undefined>;

export interface ListProjectsOptions {
  /** 1 to 200; 50 by default. */
  limit?: number;
  /** A page's `nextCursor` or `prevCursor`, read with the same sort and filters. */
  cursor?: string;
  /** `createdAt` by default. */
  sort?: "createdAt" | "name";
  /** `desc` by default. */
  sortDir?: SortDir;
  /** On `name`, `createdBy`, `changedBy` and `createdAt`. */
  filter?: ListFilter;
  includeArchived?: boolean;
  /** Adds `total` to the page; ask on the first page only. */
  includeTotal?: boolean;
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
  /** A page's `nextCursor` or `prevCursor`, read with the same sort and filters. */
  cursor?: string;
  sort?: "createdAt";
  /** `desc` (newest first) by default. */
  sortDir?: SortDir;
  /** On `action` and `userId`. */
  filter?: ListFilter;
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
