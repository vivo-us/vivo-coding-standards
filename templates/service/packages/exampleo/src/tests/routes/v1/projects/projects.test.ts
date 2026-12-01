// @module-tag int
// @module-tag projects
import { TEST_ORGANIZATION_ID } from "../../../support/pure/testClients.js";
import { outboxRowsFor, projectXid } from "../../../support/outboxLog.js";
import { getClientToken } from "../../../support/principals.js";
import type { Project, Page } from "@exampleo-io/sdk";
import { api } from "../../../support/http.js";
import { describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";

const uniqueName = () => `Project ${randomUUID()}`;

const create = async (body: Record<string, unknown>) =>
  api<Project>("POST", "/v1/projects", { as: "writer", body });

describe("POST /v1/projects", () => {
  it("returns 401 without a token", async () => {
    const res = await api("POST", "/v1/projects", { body: { name: "x" } });
    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ error: "unauthorized" });
  });

  it("returns 401 for a token Tereo does not know", async () => {
    const res = await api("POST", "/v1/projects", {
      token: "not-a-real-token",
      body: { name: "x" },
    });
    expect(res.status).toBe(401);
  });

  it("returns 403 without exampleo.projects.write", async () => {
    const res = await api("POST", "/v1/projects", {
      as: "reader",
      body: { name: uniqueName() },
    });
    expect(res.status).toBe(403);
    expect(res.body).toMatchObject({ error: "forbidden" });
  });

  it("creates a project as the client's service account", async () => {
    const name = uniqueName();
    const res = await create({ name, description: "First" });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      name,
      description: "First",
      organizationId: TEST_ORGANIZATION_ID,
      archivedAt: null,
    });
    expect(res.body.createdBy).toMatch(/^[0-9a-f-]{36}$/);
    expect(res.body.updatedBy).toBe(res.body.createdBy);
  });

  it("returns 400 with the issues for an invalid body", async () => {
    const res = await create({ name: "", extra: true });
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ error: "invalid_request" });
    expect(res.body).toHaveProperty("issues");
  });

  it("writes the audit entry and the event in the project's transaction", async () => {
    const res = await create({ name: uniqueName() });
    const rows = await outboxRowsFor(res.body.id);

    expect(rows.map((r) => r.destination).sort()).toEqual(["audit", "webhook"]);
    expect(rows.find((r) => r.destination === "audit")?.payload).toMatchObject({
      action: "CREATE",
      entityType: "Project",
      userId: res.body.createdBy,
      organizationId: TEST_ORGANIZATION_ID,
    });
    expect(
      rows.find((r) => r.destination === "webhook")?.payload
    ).toMatchObject({
      eventType: "exampleo.project.created",
      entityId: res.body.id,
    });
    const xid = await projectXid(res.body.id);
    expect(rows.every((r) => r.xid === xid)).toBe(true);
  });
});

describe("GET /v1/projects", () => {
  it("returns 403 for a client with no permissions", async () => {
    const res = await api("GET", "/v1/projects", { as: "none" });
    expect(res.status).toBe(403);
  });

  it("lists the organization's projects to a reader, newest first", async () => {
    const first = await create({ name: uniqueName() });
    const second = await create({ name: uniqueName() });

    const res = await api<Page<Project>>("GET", "/v1/projects?limit=100", {
      as: "reader",
    });

    expect(res.status).toBe(200);
    const ids = res.body.data.map((p) => p.id);
    expect(ids.indexOf(second.body.id)).toBeLessThan(
      ids.indexOf(first.body.id)
    );
    expect(
      res.body.data.every((p) => p.organizationId === TEST_ORGANIZATION_ID)
    ).toBe(true);
  });

  it("pages with an opaque cursor", async () => {
    await create({ name: uniqueName() });
    await create({ name: uniqueName() });

    const page1 = await api<Page<Project>>("GET", "/v1/projects?limit=1", {
      as: "reader",
    });
    expect(page1.body).toMatchObject({ limit: 1, hasMore: true });
    const page2 = await api<Page<Project>>(
      "GET",
      `/v1/projects?limit=1&cursor=${page1.body.nextCursor}`,
      { as: "reader" }
    );
    expect(page2.status).toBe(200);
    expect(page2.body.data[0].id).not.toBe(page1.body.data[0].id);
  });

  it("pages by name, in name order, without repeating a project", async () => {
    // Names that sort after every other test's, so they come first descending.
    const prefix = `zzzz ${randomUUID()}`;
    for (const suffix of ["b", "c", "a"]) {
      await create({ name: `${prefix} ${suffix}` });
    }

    const seen: string[] = [];
    let cursor: string | null = null;
    do {
      const after = cursor ? `&cursor=${cursor}` : "";
      const page: Page<Project> = (
        await api<Page<Project>>(
          "GET",
          `/v1/projects?limit=2&sort=name&sortDir=desc${after}`,
          { as: "reader" }
        )
      ).body;
      seen.push(...page.data.map((p) => p.id + " " + p.name));
      cursor = page.nextCursor;
    } while (cursor && seen.filter((n) => n.includes(prefix)).length < 3);

    expect(new Set(seen).size).toBe(seen.length);
    expect(
      seen.filter((n) => n.includes(prefix)).map((n) => n.slice(-1))
    ).toEqual(["c", "b", "a"]);
  });

  it("refuses a cursor read with another sort", async () => {
    await create({ name: uniqueName() });
    await create({ name: uniqueName() });
    const page1 = await api<Page<Project>>("GET", "/v1/projects?limit=1", {
      as: "reader",
    });

    const res = await api(
      "GET",
      `/v1/projects?limit=1&sortDir=asc&cursor=${page1.body.nextCursor}`,
      { as: "reader" }
    );
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ error: "invalid_cursor" });
  });

  it("filters by name, ignoring case and treating % as itself", async () => {
    const tag = randomUUID();
    const match = await create({ name: `Report 100% ${tag}` });
    await create({ name: `Report 100 ${tag}` });

    const res = await api<Page<Project>>(
      "GET",
      `/v1/projects?filter[name]=${encodeURIComponent(`100% ${tag}`.toUpperCase())}&filter[name_op]=contains`,
      { as: "reader" }
    );

    expect(res.status).toBe(200);
    expect(res.body.data.map((p) => p.id)).toEqual([match.body.id]);
  });

  it("filters by who changed a project, through its activity", async () => {
    const project = await create({ name: uniqueName() });
    const ids = async (userId: string) =>
      (
        await api<Page<Project>>(
          "GET",
          `/v1/projects?limit=200&filter[changedBy]=${userId}`,
          { as: "reader" }
        )
      ).body.data.map((p) => p.id);

    expect(await ids(project.body.createdBy)).toContain(project.body.id);
    expect(await ids(randomUUID())).toEqual([]);
  });

  it("pages back with prevCursor to the same pages", async () => {
    const prefix = `Pager ${randomUUID()}`;
    for (const n of [1, 2, 3, 4, 5]) await create({ name: `${prefix} ${n}` });
    const read = async (cursor?: string) =>
      (
        await api<Page<Project>>(
          "GET",
          `/v1/projects?limit=2&sort=name&sortDir=asc&filter[name]=${encodeURIComponent(prefix)}&filter[name_op]=startsWith${cursor ? `&cursor=${cursor}` : ""}`,
          { as: "reader" }
        )
      ).body;
    const names = (page: Page<Project>) =>
      page.data.map((p) => p.name.slice(-1));

    const page1 = await read();
    const page2 = await read(page1.nextCursor!);
    const page3 = await read(page2.nextCursor!);
    expect([page1, page2, page3].map(names)).toEqual([
      ["1", "2"],
      ["3", "4"],
      ["5"],
    ]);
    expect(page1.prevCursor).toBeNull();

    const back2 = await read(page3.prevCursor!);
    const back1 = await read(back2.prevCursor!);
    expect([back2, back1].map(names)).toEqual([
      ["3", "4"],
      ["1", "2"],
    ]);
    expect(back1).toMatchObject({ prevCursor: null, hasMore: true });
  });

  it("gives the total the filters match, on request", async () => {
    const prefix = `Counted ${randomUUID()}`;
    for (const n of [1, 2, 3]) await create({ name: `${prefix} ${n}` });
    const query = `filter[name]=${encodeURIComponent(prefix)}&filter[name_op]=startsWith&limit=1`;

    const page1 = await api<Page<Project>>(
      "GET",
      `/v1/projects?${query}&includeTotal=true`,
      { as: "reader" }
    );
    expect(page1.body).toMatchObject({ total: 3, hasMore: true });

    const page2 = await api<Page<Project>>(
      "GET",
      `/v1/projects?${query}&cursor=${page1.body.nextCursor}`,
      { as: "reader" }
    );
    expect(page2.status).toBe(200);
    expect(page2.body).not.toHaveProperty("total");
  });

  it("returns 400 for a filter the list doesn't allow", async () => {
    const res = await api("GET", "/v1/projects?filter[apiToken]=x", {
      as: "reader",
    });
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ error: "invalid_request" });
  });

  it.each([
    ["a filter changed", "&filter[name_op]=startsWith&filter[name]=P"],
    ["includeArchived changed", "&includeArchived=true"],
  ])("refuses a cursor read with %s", async (_, change) => {
    await create({ name: uniqueName() });
    await create({ name: uniqueName() });
    const page1 = await api<Page<Project>>("GET", "/v1/projects?limit=1", {
      as: "reader",
    });

    const res = await api(
      "GET",
      `/v1/projects?limit=1${change}&cursor=${page1.body.nextCursor}`,
      { as: "reader" }
    );
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ error: "invalid_cursor" });
  });

  it("leaves archived projects out unless includeArchived=true", async () => {
    const project = await create({ name: uniqueName() });
    await api("POST", `/v1/projects/${project.body.id}/archive`, {
      as: "archiver",
    });

    const ids = async (query: string) =>
      (
        await api<Page<Project>>("GET", `/v1/projects?limit=100${query}`, {
          as: "reader",
        })
      ).body.data.map((p) => p.id);

    expect(await ids("")).not.toContain(project.body.id);
    expect(await ids("&includeArchived=true")).toContain(project.body.id);
  });

  it("returns 400 for an invalid cursor", async () => {
    const res = await api("GET", "/v1/projects?cursor=nope", { as: "reader" });
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ error: "invalid_cursor" });
  });

  it("accepts the same real token on every request", async () => {
    const token = await getClientToken("reader");
    const res = await api("GET", "/v1/projects", { token });
    expect(res.status).toBe(200);
  });
});
