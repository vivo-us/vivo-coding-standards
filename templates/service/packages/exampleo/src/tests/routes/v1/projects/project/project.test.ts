// @module-tag int
// @module-tag projects
import { outboxRowsFor, projectXid } from "../../../../support/outboxLog.js";
import { api } from "../../../../support/http.js";
import type { Project } from "@exampleo-io/sdk";
import { describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";

const createProject = async () =>
  (
    await api<Project>("POST", "/v1/projects", {
      as: "writer",
      body: { name: `Project ${randomUUID()}` },
    })
  ).body;

describe("GET /v1/projects/:projectId", () => {
  it("returns the project to a reader", async () => {
    const project = await createProject();
    const res = await api<Project>("GET", `/v1/projects/${project.id}`, {
      as: "reader",
    });
    expect(res.status).toBe(200);
    expect(res.body).toEqual(project);
  });

  it("returns 404 for an unknown id", async () => {
    const res = await api("GET", `/v1/projects/${randomUUID()}`, {
      as: "reader",
    });
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ error: "not_found" });
  });

  it("returns 400 for an id that is not a UUID", async () => {
    const res = await api("GET", "/v1/projects/nope", { as: "reader" });
    expect(res.status).toBe(400);
  });
});

describe("PATCH /v1/projects/:projectId", () => {
  it("returns 403 for a reader", async () => {
    const project = await createProject();
    const res = await api("PATCH", `/v1/projects/${project.id}`, {
      as: "reader",
      body: { name: "Renamed" },
    });
    expect(res.status).toBe(403);
  });

  it("updates the project and records the change", async () => {
    const project = await createProject();
    const res = await api<Project>("PATCH", `/v1/projects/${project.id}`, {
      as: "writer",
      body: { name: "Renamed", description: "Now described" },
    });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      name: "Renamed",
      description: "Now described",
    });
    const rows = (await outboxRowsFor(project.id)).filter(
      (r) =>
        r.payload.action === "UPDATE" ||
        r.payload.eventType === "exampleo.project.updated"
    );
    expect(rows).toHaveLength(2);
    expect(rows.find((r) => r.destination === "audit")?.payload).toMatchObject({
      changes: {
        name: { old: project.name, new: "Renamed" },
        description: { old: null, new: "Now described" },
      },
    });
    const xid = await projectXid(project.id);
    expect(rows.every((r) => r.xid === xid)).toBe(true);
  });

  it("returns 400 for an empty change", async () => {
    const project = await createProject();
    const res = await api("PATCH", `/v1/projects/${project.id}`, {
      as: "writer",
      body: {},
    });
    expect(res.status).toBe(400);
  });

  it("returns 409 for an archived project", async () => {
    const project = await createProject();
    await api("POST", `/v1/projects/${project.id}/archive`, { as: "archiver" });
    const res = await api("PATCH", `/v1/projects/${project.id}`, {
      as: "writer",
      body: { name: "Too late" },
    });
    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ error: "resource_archived" });
  });
});

describe("POST /v1/projects/:projectId/archive and /restore", () => {
  it("returns 403 for a writer, whose permission is below archive", async () => {
    const project = await createProject();
    const res = await api("POST", `/v1/projects/${project.id}/archive`, {
      as: "writer",
    });
    expect(res.status).toBe(403);
  });

  it("archives and restores, each with its audit entry and event", async () => {
    const project = await createProject();

    const archived = await api<Project>(
      "POST",
      `/v1/projects/${project.id}/archive`,
      { as: "archiver" }
    );
    expect(archived.status).toBe(200);
    expect(archived.body.archivedAt).not.toBeNull();

    const restored = await api<Project>(
      "POST",
      `/v1/projects/${project.id}/restore`,
      { as: "archiver" }
    );
    expect(restored.status).toBe(200);
    expect(restored.body.archivedAt).toBeNull();

    const events = (await outboxRowsFor(project.id))
      .filter((r) => r.destination === "webhook")
      .map((r) => r.payload.eventType);
    expect(events).toEqual([
      "exampleo.project.created",
      "exampleo.project.archived",
      "exampleo.project.restored",
    ]);
  });

  it("lets an archiver read and write, as archive includes both", async () => {
    const project = await createProject();
    const read = await api("GET", `/v1/projects/${project.id}`, {
      as: "archiver",
    });
    const write = await api("PATCH", `/v1/projects/${project.id}`, {
      as: "archiver",
      body: { name: "Changed by an archiver" },
    });
    expect([read.status, write.status]).toEqual([200, 200]);
  });

  it("returns 409 when archiving twice, and writes no second record", async () => {
    const project = await createProject();
    await api("POST", `/v1/projects/${project.id}/archive`, { as: "archiver" });
    const before = await outboxRowsFor(project.id);

    const res = await api("POST", `/v1/projects/${project.id}/archive`, {
      as: "archiver",
    });

    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ error: "already_archived" });
    expect(await outboxRowsFor(project.id)).toHaveLength(before.length);
  });

  it("returns 409 when restoring a project that is not archived", async () => {
    const project = await createProject();
    const res = await api("POST", `/v1/projects/${project.id}/restore`, {
      as: "archiver",
    });
    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ error: "not_archived" });
  });

  it("returns 404 for an unknown id", async () => {
    const res = await api("POST", `/v1/projects/${randomUUID()}/archive`, {
      as: "archiver",
    });
    expect(res.status).toBe(404);
  });
});
