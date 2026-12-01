// @module-tag int
// @module-tag platform
import { api } from "../../../support/http.js";
import { describe, expect, it } from "vitest";

describe("GET /v1/status", () => {
  it("answers without a token", async () => {
    const res = await api("GET", "/v1/status");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      service: "exampleo",
      version: expect.stringMatching(/^\d+\.\d+\.\d+/),
    });
  });
});
