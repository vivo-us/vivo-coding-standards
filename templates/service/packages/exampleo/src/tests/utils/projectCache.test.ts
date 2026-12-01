// @module-tag int
// @module-tag projects
import { getProjectCached, isProjectCached } from "../../utils/projectCache.js";
import { TEST_ORGANIZATION_ID } from "../support/pure/testClients.js";
import { closeRedis, initializeRedis } from "../../utils/redis.js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { waitUntil } from "../support/socket.js";
import type { Project } from "@exampleo-io/sdk";
import { api } from "../support/http.js";
import { randomUUID } from "node:crypto";
import {
  startCacheBroadcast,
  stopCacheBroadcast,
} from "../../utils/cacheBroadcast.js";

// This test process is a second instance of the app beside the server.
describe("project cache across instances", () => {
  beforeAll(async () => {
    await initializeRedis();
    await startCacheBroadcast();
  });
  afterAll(async () => {
    await stopCacheBroadcast();
    await closeRedis();
  });

  it("drops its copy when another instance changes the project", async () => {
    const { body: project } = await api<Project>("POST", "/v1/projects", {
      as: "writer",
      body: { name: `Cached ${randomUUID()}` },
    });
    await getProjectCached(project.id, TEST_ORGANIZATION_ID);
    expect(isProjectCached(project.id)).toBe(true);

    await api("PATCH", `/v1/projects/${project.id}`, {
      as: "writer",
      body: { name: "Changed elsewhere" },
    });

    await waitUntil(() => !isProjectCached(project.id), 5000);
    const fresh = await getProjectCached(project.id, TEST_ORGANIZATION_ID);
    expect(fresh?.name).toBe("Changed elsewhere");
  });

  it("never serves another organization's project from the cache", async () => {
    const { body: project } = await api<Project>("POST", "/v1/projects", {
      as: "writer",
      body: { name: `Cached ${randomUUID()}` },
    });
    await getProjectCached(project.id, TEST_ORGANIZATION_ID);
    expect(await getProjectCached(project.id, randomUUID())).toBeNull();
  });
});
