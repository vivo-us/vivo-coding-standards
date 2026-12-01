// @module-tag int
// @module-tag platform
import { describe, expect, it } from "vitest";
import { api } from "../../support/http.js";

describe("/health", () => {
  it("GET /health/live answers while the process runs", async () => {
    const res = await api("GET", "/health/live");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
  });

  it.each(["/health/ready", "/health"])(
    "GET %s reports Postgres and Redis up, without a token",
    async (path) => {
      const res = await api("GET", path);
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ status: "ok", postgres: "ok", redis: "ok" });
    }
  );
});
