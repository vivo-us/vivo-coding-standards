// @module-tag int
// @module-tag projects
import { apiTokenContext } from "../../../../../routes/v1/projects/controllers.js";
import { getClientToken } from "../../../../support/principals.js";
import { prisma } from "../../../../../utils/db/prisma.js";
import { baseUrl, api } from "../../../../support/http.js";
import { open } from "../../../../../utils/encryption.js";
import type { Project } from "@exampleo-io/sdk";
import { describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";

const createProject = async (body: Record<string, unknown> = {}) =>
  (
    await api<Project>("POST", "/v1/projects", {
      as: "archiver",
      body: { name: `ETag ${randomUUID()}`, ...body },
    })
  ).body;

const request = async (
  method: string,
  path: string,
  headers: Record<string, string>,
  body?: unknown
) => {
  const res = await fetch(`${baseUrl()}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${await getClientToken("archiver")}`,
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return {
    status: res.status,
    etag: res.headers.get("etag"),
    body: text ? (JSON.parse(text) as Record<string, unknown>) : null,
  };
};

describe("ETags and If-Match", () => {
  it("returns a strong ETag, and 304 for If-None-Match with it", async () => {
    const project = await createProject();
    const first = await request("GET", `/v1/projects/${project.id}`, {});
    expect(first.etag).toMatch(/^"[^"]+"$/);
    const again = await request("GET", `/v1/projects/${project.id}`, {
      "If-None-Match": first.etag!,
      // fetch adds `Cache-Control: no-cache` to a conditional request that
      // sets none, which makes Express skip the 304.
      "Cache-Control": "max-age=0",
    });
    expect(again.status).toBe(304);
  });

  it("applies a change whose If-Match is current, and refuses a stale one with 412", async () => {
    const project = await createProject();
    const { etag } = await request("GET", `/v1/projects/${project.id}`, {});

    const changed = await request(
      "PATCH",
      `/v1/projects/${project.id}`,
      { "If-Match": etag! },
      { name: "First writer" }
    );
    expect(changed.status).toBe(200);
    expect(changed.etag).not.toBe(etag);

    const stale = await request(
      "PATCH",
      `/v1/projects/${project.id}`,
      { "If-Match": etag! },
      { name: "Second writer" }
    );
    expect(stale.status).toBe(412);
    expect(stale.body).toMatchObject({ error: "precondition_failed" });

    const archive = await request(
      "POST",
      `/v1/projects/${project.id}/archive`,
      {
        "If-Match": etag!,
      }
    );
    expect(archive.status).toBe(412);
  });
});

describe("the API token", () => {
  it("is write-only and stored sealed", async () => {
    const project = await createProject({ apiToken: "tok_live_123" });
    expect(project).toMatchObject({ hasApiToken: true });
    expect(JSON.stringify(project)).not.toContain("tok_live_123");

    const row = await prisma.project.findUniqueOrThrow({
      where: { id: project.id },
    });
    expect(row.apiTokenSealed).not.toContain("tok_live_123");
    expect(open(row.apiTokenSealed!, apiTokenContext(project.id))).toBe(
      "tok_live_123"
    );

    const cleared = await api<Project>("PATCH", `/v1/projects/${project.id}`, {
      as: "writer",
      body: { apiToken: null },
    });
    expect(cleared.body.hasApiToken).toBe(false);
  });
});

describe("request limits and error bodies", () => {
  it("refuses a homepage on a private address with 400", async () => {
    const res = await api("POST", "/v1/projects", {
      as: "writer",
      body: { name: "SSRF", homepageUrl: "http://169.254.169.254/latest" },
    });
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({
      error: "invalid_request",
      issues: [expect.objectContaining({ path: "homepageUrl" })],
    });
  });

  it("refuses a body over the limit with 413 in the standard shape", async () => {
    const res = await api("POST", "/v1/projects", {
      as: "writer",
      body: { name: "x", description: "x".repeat(200_000) },
    });
    expect(res.status).toBe(413);
    expect(res.body).toMatchObject({
      error: "payload_too_large",
      request_id: expect.any(String),
    });
  });
});
