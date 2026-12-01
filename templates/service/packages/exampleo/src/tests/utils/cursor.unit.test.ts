// @module-tag unit
// @module-tag platform
import { describe, expect, it } from "vitest";
import {
  afterCursor,
  decodeCursor,
  defineList,
  encodeCursor,
  listOf,
} from "../../utils/cursor.js";

const keys = new Map([
  ["c1", Buffer.alloc(32, 1)],
  ["c2", Buffer.alloc(32, 2)],
]);
const list = listOf({ baseUrl: "/v1/projects", path: "/" });
const payload = {
  l: list,
  s: "name",
  d: "asc" as const,
  k: "Beta",
  id: "01937c5e-8f2a-7b3c-9d4e-5f6a7b8c9d0e",
};
const expected = { list, sort: "name", sortDir: "asc" as const };

const refused = (message = "Invalid cursor") =>
  expect.objectContaining({ statusCode: 400, code: "invalid_cursor", message });

describe("cursor", () => {
  it("round-trips its payload", () => {
    const cursor = encodeCursor(payload, "c1", keys);
    expect(decodeCursor(cursor, expected, keys)).toMatchObject(payload);
  });

  it("still verifies under an older key after the signing key moves on", () => {
    const old = encodeCursor(payload, "c1", keys);
    expect(encodeCursor(payload, "c2", keys)).not.toBe(old);
    expect(decodeCursor(old, expected, keys)).toMatchObject(payload);
  });

  it("is refused once its key leaves CURSOR_KEYS", () => {
    const cursor = encodeCursor(payload, "c1", keys);
    const ring = new Map([["c2", Buffer.alloc(32, 2)]]);
    expect(() => decodeCursor(cursor, expected, ring)).toThrow(refused());
  });

  it("refuses a cursor whose payload was changed", () => {
    const [, tag] = encodeCursor(payload, "c1", keys).split(".");
    const forged = Buffer.from(
      JSON.stringify({ v: 1, kid: "c1", ...payload, k: "Alpha" })
    ).toString("base64url");
    expect(() => decodeCursor(`${forged}.${tag}`, expected, keys)).toThrow(
      refused()
    );
  });

  it.each(["", "nope", "a.b.c", "e30.AAAA"])("refuses %j", (raw) => {
    expect(() => decodeCursor(raw, expected, keys)).toThrow(refused());
  });

  it("refuses a cursor from another list", () => {
    const cursor = encodeCursor(payload, "c1", keys);
    const other = listOf({ baseUrl: "/v1/projects/p1/activity", path: "/" });
    expect(() =>
      decodeCursor(cursor, { ...expected, list: other }, keys)
    ).toThrow(refused("Cursor belongs to another list"));
  });

  it.each([
    { sort: "createdAt", sortDir: "asc" as const },
    { sort: "name", sortDir: "desc" as const },
  ])("refuses a cursor read with %o", (sort) => {
    const cursor = encodeCursor(payload, "c1", keys);
    expect(() => decodeCursor(cursor, { ...expected, ...sort }, keys)).toThrow(
      refused("Cursor belongs to another sort")
    );
  });
});

describe("afterCursor", () => {
  it("compares the tie-breaker alone when sorting by it", () => {
    expect(
      afterCursor({ d: "desc", k: "x", id: "x" }, "id", "id", false)
    ).toEqual({ id: { lt: "x" } });
  });

  it("breaks ties on the id, ascending, whatever the direction", () => {
    expect(
      afterCursor({ d: "desc", k: "B", id: "i" }, "name", "id", false)
    ).toEqual({ OR: [{ name: { lt: "B" } }, { name: "B", id: { gt: "i" } }] });
  });

  it("reaches the NULLs that sort last ascending", () => {
    expect(
      afterCursor({ d: "asc", k: "B", id: "i" }, "name", "id", true)
    ).toEqual({
      OR: [
        { name: { gt: "B" } },
        { name: "B", id: { gt: "i" } },
        { name: null },
      ],
    });
  });

  it("goes on past the NULLs that sort first descending", () => {
    expect(
      afterCursor({ d: "desc", k: null, id: "i" }, "name", "id", true)
    ).toEqual({
      OR: [{ name: null, id: { gt: "i" } }, { name: { not: null } }],
    });
  });
});

describe("defineList", () => {
  const people = defineList({
    sortFields: { createdAt: "id", name: "name" },
    defaultSort: "createdAt",
  });
  const req = { baseUrl: "/v1/people", path: "/" } as Parameters<
    typeof people.window
  >[0];

  it("defaults to 50 a page, newest first, and refuses more than 200", () => {
    expect(people.query.limit.parse(undefined)).toBe(50);
    expect(people.query.sort.parse(undefined)).toBe("createdAt");
    expect(people.query.sortDir.parse(undefined)).toBe("desc");
    expect(people.query.limit.safeParse(201).success).toBe(false);
    expect(people.query.sort.safeParse("email").success).toBe(false);
  });

  it("orders by the sort field, then the id", () => {
    expect(
      people.window(req, { limit: 2, sort: "name", sortDir: "desc" })
    ).toEqual({
      where: {},
      orderBy: [{ name: "desc" }, { id: "asc" }],
      take: 3,
    });
  });

  it("answers a page and a cursor that continues it", () => {
    const query = { limit: 2, sort: "name" as const, sortDir: "asc" as const };
    const rows = [
      { id: "a", name: "Ann" },
      { id: "b", name: "Bo" },
      { id: "c", name: "Cy" },
    ];
    const page = people.page(req, query, rows, (r) => r.name);
    expect(page).toMatchObject({
      data: ["Ann", "Bo"],
      hasMore: true,
      limit: 2,
    });
    expect(
      people.window(req, { ...query, cursor: page.nextCursor! }).where
    ).toEqual({
      OR: [{ name: { gt: "Bo" } }, { name: "Bo", id: { gt: "b" } }],
    });
  });

  it("answers no cursor on the last page", () => {
    const query = {
      limit: 2,
      sort: "createdAt" as const,
      sortDir: "desc" as const,
    };
    expect(people.page(req, query, [{ id: "a" }], (r) => r)).toEqual({
      data: [{ id: "a" }],
      hasMore: false,
      limit: 2,
      nextCursor: null,
    });
  });
});
