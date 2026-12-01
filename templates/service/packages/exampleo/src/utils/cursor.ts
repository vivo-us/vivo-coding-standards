import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { parseFilters, type FilterField } from "./filters.js";
import { BadRequestError } from "./errors.js";
import type { Request } from "express";
import env from "../env.js";
import { z } from "zod";

// Cursor pagination (standards 5.15). A cursor is base64url JSON naming the
// list it came from, the sort and filters it continues, and the last row's
// sort value and id, then an HMAC of that JSON: `<payload>.<tag>`. It names the key that
// signed it, so after CURSOR_KEY_ID moves to a new key, cursors signed with
// the old one keep working while that key stays in CURSOR_KEYS.

export type SortDir = "asc" | "desc";
type SortValue = string | number | null;

interface CursorPayload {
  v: 1;
  /** The id in CURSOR_KEYS of the key that signed it. */
  kid: string;
  /** The list: a hash of the request path. */
  l: string;
  /** A hash of every other query parameter but `limit`: the filters. */
  f: string;
  s: string;
  d: SortDir;
  /** The last row's sort value. */
  k: SortValue;
  /** The last row's tie-breaker. */
  id: string | number;
}

const TAG_BYTES = 16;

const tagOf = (body: string, key: Buffer) =>
  createHmac("sha256", key).update(body).digest().subarray(0, TAG_BYTES);

const hash = (text: string) =>
  createHash("sha256").update(text).digest("base64url").slice(0, 16);

// Keys sorted at every level, so the order of the query string doesn't matter.
const canonical = (value: unknown): unknown => {
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(canonical);
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((k) => [k, canonical((value as Record<string, unknown>)[k])])
    );
  }
  return value;
};

const PAGING_KEYS = new Set(["limit", "cursor", "sort", "sortDir"]);

/**
 * The filters a parsed list query applies: every parameter but the paging
 * ones (`sort` and `sortDir` are checked on their own).
 */
export const filtersOf = (query: object): string =>
  hash(
    JSON.stringify(
      canonical(
        Object.fromEntries(
          Object.entries(query).filter(([k]) => !PAGING_KEYS.has(k))
        )
      )
    )
  );

/** The list a request reads: its path, without the query string. */
export const listOf = (req: Pick<Request, "baseUrl" | "path">): string =>
  hash(req.baseUrl + req.path);

export const encodeCursor = (
  payload: Omit<CursorPayload, "v" | "kid">,
  keyId: string = env.CURSOR_KEY_ID,
  keys: Map<string, Buffer> = env.CURSOR_KEYS
): string => {
  const key = keys.get(keyId);
  if (!key) throw new Error(`Cursor key ${keyId} is not in CURSOR_KEYS`);
  const body: CursorPayload = { v: 1, kid: keyId, ...payload };
  const b64 = Buffer.from(JSON.stringify(body), "utf8").toString("base64url");
  return `${b64}.${tagOf(b64, key).toString("base64url")}`;
};

const invalid = (message = "Invalid cursor") =>
  new BadRequestError("invalid_cursor", message);

const PayloadSchema = z.strictObject({
  v: z.literal(1),
  kid: z.string(),
  l: z.string(),
  f: z.string(),
  s: z.string(),
  d: z.enum(["asc", "desc"]),
  k: z.union([z.string(), z.number(), z.null()]),
  id: z.union([z.string(), z.number()]),
});

/**
 * The cursor's payload, once its tag checks out under the key it names and it
 * belongs to this list and sort; anything else is 400 `invalid_cursor`.
 */
export const decodeCursor = (
  raw: string,
  expected: { list: string; filters: string; sort: string; sortDir: SortDir },
  keys: Map<string, Buffer> = env.CURSOR_KEYS
): CursorPayload => {
  const [b64, tag, ...rest] = raw.split(".");
  if (!b64 || !tag || rest.length > 0) throw invalid();
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(b64, "base64url").toString("utf8"));
  } catch {
    throw invalid();
  }
  // Nothing but the key id is read before the tag is checked.
  const kid = (parsed as { kid?: unknown } | null)?.kid;
  const key = typeof kid === "string" ? keys.get(kid) : undefined;
  if (!key) throw invalid();
  const got = Buffer.from(tag, "base64url");
  const want = tagOf(b64, key);
  if (got.length !== want.length || !timingSafeEqual(got, want)) {
    throw invalid();
  }
  const payload = PayloadSchema.safeParse(parsed);
  if (!payload.success) throw invalid();
  if (payload.data.l !== expected.list) {
    throw invalid("Cursor belongs to another list");
  }
  if (payload.data.s !== expected.sort || payload.data.d !== expected.sortDir) {
    throw invalid("Cursor belongs to another sort");
  }
  if (payload.data.f !== expected.filters) {
    throw invalid("Cursor belongs to other filters");
  }
  return payload.data;
};

/**
 * A Prisma `where` for the rows after the cursor's, in keyset order on
 * (sort field, tie-breaker). The tie-breaker is always ascending.
 */
export const afterCursor = (
  cursor: Pick<CursorPayload, "d" | "k" | "id">,
  field: string,
  tiebreaker: string,
  nullable: boolean
): Record<string, unknown> => {
  const op = cursor.d === "asc" ? "gt" : "lt";
  // Sorting by the tie-breaker itself: its values are unique.
  if (field === tiebreaker) return { [field]: { [op]: cursor.k } };
  const afterTie = { [tiebreaker]: { gt: cursor.id } };
  // Postgres puts NULLs last ascending and first descending, and no
  // comparison matches them, so they need their own clauses.
  if (cursor.k === null) {
    return {
      OR: [
        { [field]: null, ...afterTie },
        ...(cursor.d === "desc" ? [{ [field]: { not: null } }] : []),
      ],
    };
  }
  return {
    OR: [
      { [field]: { [op]: cursor.k } },
      { [field]: cursor.k, ...afterTie },
      ...(nullable && cursor.d === "asc" ? [{ [field]: null }] : []),
    ],
  };
};

const sortValueOf = (value: unknown): SortValue => {
  if (value instanceof Date) return value.toISOString();
  if (value === null || typeof value === "string" || typeof value === "number")
    return value;
  throw new Error(`Cannot page on a sort value of type ${typeof value}`);
};

/** What a list's `window` hands the database layer. */
export interface ListWindow {
  where: Record<string, unknown>;
  orderBy: Record<string, SortDir>[];
  take: number;
}

export interface ListQuery<S extends string> {
  limit: number;
  cursor?: string;
  sort: S;
  sortDir: SortDir;
  /** The `where` the query's `filter[…]` keys ask for. */
  filterWhere?: Record<string, unknown>;
}

/**
 * One cursor-paginated list: its query schema (`limit`, `cursor`, `sort`,
 * `sortDir` and `filter[…]`), the Prisma window a request reads, and the page
 * it answers.
 */
export const defineList = <S extends string>(config: {
  /** API sort name → Prisma field. */
  sortFields: Record<S, string>;
  defaultSort: NoInfer<S>;
  defaultDir?: SortDir;
  defaultLimit?: number;
  maxLimit?: number;
  /** Sort names whose column can be NULL. */
  nullable?: NoInfer<S>[];
  tiebreaker?: string;
  /** Filter name → the operators and values it takes. */
  filters?: Record<string, FilterField>;
}) => {
  const {
    sortFields,
    defaultSort,
    defaultDir = "desc",
    defaultLimit = 50,
    maxLimit = 200,
    nullable = [],
    tiebreaker = "id",
    filters = {},
  } = config;
  const names = Object.keys(sortFields) as [S, ...S[]];
  const paging = {
    limit: z.coerce.number().int().min(1).max(maxLimit).default(defaultLimit),
    cursor: z.string().min(1).max(1024).optional(),
    sort: z.enum(names).default(defaultSort),
    sortDir: z.enum(["asc", "desc"]).default(defaultDir),
  };

  return {
    /**
     * The endpoint's query schema: the paging parameters, the list's
     * `filter[…]` keys (parsed into `filterWhere`) and `extra`, the
     * endpoint's own parameters.
     */
    schema: <E extends Record<string, z.ZodType> = Record<never, z.ZodType>>(
      extra: E = {} as E
    ) =>
      z.looseObject({ ...paging, ...extra }).transform((query, ctx) => {
        const filterWhere = parseFilters(query, filters, ctx);
        const rest = Object.fromEntries(
          Object.entries(query).filter(([k]) => !k.startsWith("filter["))
        );
        return { ...rest, filterWhere } as z.output<
          z.ZodObject<typeof paging & E>
        > & { filterWhere: Record<string, unknown> };
      }),

    /** Prisma's `where` (the keyset condition, if any), `orderBy` and `take`. */
    window: (req: Request, query: ListQuery<S>): ListWindow => {
      const field = sortFields[query.sort];
      const keyset = query.cursor
        ? afterCursor(
            decodeCursor(query.cursor, {
              list: listOf(req),
              filters: filtersOf(query),
              sort: query.sort,
              sortDir: query.sortDir,
            }),
            field,
            tiebreaker,
            nullable.includes(query.sort)
          )
        : {};
      const parts = [query.filterWhere ?? {}, keyset].filter(
        (part) => Object.keys(part).length > 0
      );
      const where = parts.length > 0 ? { AND: parts } : {};
      const orderBy = [
        { [field]: query.sortDir },
        ...(field === tiebreaker ? [] : [{ [tiebreaker]: "asc" as const }]),
      ];
      // One row past the page says whether another page exists.
      return { where, orderBy, take: query.limit + 1 };
    },

    /** `{ data, hasMore, limit, nextCursor }` from the rows `window` read. */
    page: <R extends object, T>(
      req: Request,
      query: ListQuery<S>,
      rows: R[],
      format: (row: R) => T
    ) => {
      const hasMore = rows.length > query.limit;
      const kept = hasMore ? rows.slice(0, query.limit) : rows;
      const last = kept.at(-1) as Record<string, unknown> | undefined;
      const nextCursor =
        hasMore && last
          ? encodeCursor({
              l: listOf(req),
              f: filtersOf(query),
              s: query.sort,
              d: query.sortDir,
              k: sortValueOf(last[sortFields[query.sort]]),
              id: last[tiebreaker] as string | number,
            })
          : null;
      return {
        data: kept.map(format),
        hasMore,
        limit: query.limit,
        nextCursor,
      };
    },
  };
};
