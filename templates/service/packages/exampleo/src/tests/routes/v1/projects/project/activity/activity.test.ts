// @module-tag int
// @module-tag projects
import type { Page, Project, ProjectActivity } from "@exampleo-io/sdk";
import { api } from "../../../../../support/http.js";
import { describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";

describe("GET /v1/projects/:projectId/activity", () => {
  it("lists who did what, newest first, a page at a time", async () => {
    const { body: project } = await api<Project>("POST", "/v1/projects", {
      as: "archiver",
      body: { name: `Activity ${randomUUID()}` },
    });
    await api("PATCH", `/v1/projects/${project.id}`, {
      as: "archiver",
      body: { name: "Renamed" },
    });
    await api("POST", `/v1/projects/${project.id}/archive`, { as: "archiver" });

    const page1 = await api<Page<ProjectActivity>>(
      "GET",
      `/v1/projects/${project.id}/activity?limit=2`,
      { as: "reader" }
    );
    expect(page1.status).toBe(200);
    expect(page1.body.data.map((a) => a.action)).toEqual([
      "archived",
      "updated",
    ]);
    expect(page1.body.data[0].userId).toBe(project.createdBy);

    const page2 = await api<Page<ProjectActivity>>(
      "GET",
      `/v1/projects/${project.id}/activity?limit=2&cursor=${page1.body.nextCursor}`,
      { as: "reader" }
    );
    expect(page2.body).toMatchObject({ hasMore: false, nextCursor: null });
    expect(page2.body.data.map((a) => a.action)).toEqual(["created"]);
  });

  it("filters by action", async () => {
    const { body: project } = await api<Project>("POST", "/v1/projects", {
      as: "archiver",
      body: { name: `Activity ${randomUUID()}` },
    });
    await api("POST", `/v1/projects/${project.id}/archive`, { as: "archiver" });

    const res = await api<Page<ProjectActivity>>(
      "GET",
      `/v1/projects/${project.id}/activity?filter[action]=created,archived&filter[action_op]=in&sortDir=asc`,
      { as: "reader" }
    );
    expect(res.status).toBe(200);
    expect(res.body.data.map((a) => a.action)).toEqual(["created", "archived"]);

    const archived = await api<Page<ProjectActivity>>(
      "GET",
      `/v1/projects/${project.id}/activity?filter[action]=archived`,
      { as: "reader" }
    );
    expect(archived.body.data.map((a) => a.action)).toEqual(["archived"]);
  });

  it("doesn't give a total", async () => {
    const { body: project } = await api<Project>("POST", "/v1/projects", {
      as: "archiver",
      body: { name: `Activity ${randomUUID()}` },
    });
    const res = await api(
      "GET",
      `/v1/projects/${project.id}/activity?includeTotal=true`,
      { as: "reader" }
    );
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ error: "invalid_request" });
  });

  it("returns 404 for an unknown project", async () => {
    const res = await api("GET", `/v1/projects/${randomUUID()}/activity`, {
      as: "reader",
    });
    expect(res.status).toBe(404);
  });
});
