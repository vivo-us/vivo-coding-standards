// @module-tag int
// @module-tag platform
import { describe, expect, it } from "vitest";
import { api } from "./support/http.js";

describe("app", () => {
  it("answers an unknown API path with a JSON 404", async () => {
    const res = await api("GET", "/v1/nope");
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ error: "not_found" });
  });

  it("refuses an over-long URL with 414 and carries the request id in the error", async () => {
    const res = await api("GET", `/v1/${"a".repeat(3000)}`);
    expect(res.status).toBe(414);
    expect(res.body).toMatchObject({
      error: "uri_too_long",
      request_id: res.headers.get("x-request-id"),
    });
  });

  it("echoes a well-formed X-Request-ID and makes one up otherwise", async () => {
    const res = await fetch(`${process.env.TEST_BASE_URL}/health`, {
      headers: { "X-Request-ID": "req-123" },
    });
    expect(res.headers.get("x-request-id")).toBe("req-123");
    const generated = await api("GET", "/health");
    expect(generated.headers.get("x-request-id")).toMatch(/^[0-9a-f-]{36}$/);
  });
});
