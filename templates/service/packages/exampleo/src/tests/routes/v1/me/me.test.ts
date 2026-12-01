// @module-tag int
// @module-tag platform
import { TEST_ORGANIZATION_ID } from "../../../support/pure/testClients.js";
import { userIdOf } from "../../../support/principals.js";
import { api } from "../../../support/http.js";
import { describe, expect, it } from "vitest";

describe("GET /v1/me", () => {
  it("answers with the caller and the permissions the hierarchy gives them", async () => {
    const res = await api("GET", "/v1/me", { as: "archiver" });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      id: await userIdOf("archiver"),
      name: expect.toSatisfy((v) => v === null || typeof v === "string"),
      email: expect.toSatisfy((v) => v === null || typeof v === "string"),
      organizationId: TEST_ORGANIZATION_ID,
      permissions: [
        "exampleo.projects.read",
        "exampleo.projects.write",
        "exampleo.projects.archive",
      ],
    });
  });

  it("answers a caller holding none of Exampleo's permissions", async () => {
    const res = await api("GET", "/v1/me", { as: "none" });
    expect(res.status).toBe(200);
    expect(res.body.permissions).toEqual([]);
  });

  it("returns 401 without a token", async () => {
    const res = await api("GET", "/v1/me");
    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ error: "unauthorized" });
  });
});
