// @module-tag int
// @module-tag platform
import { describe, expect, it } from "vitest";
import { api } from "../../support/http.js";

describe("the UI at /", () => {
  it("serves the app shell for client-side routes", async () => {
    const res = await api("GET", "/projects/anything");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/html");
  });

  it("serves the build's files", async () => {
    const res = await api("GET", "/assets/app.js");
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("immutable");
  });

  it("gives the page its own security policy, which lets it reach Tereo", async () => {
    const res = await api("GET", "/projects");
    expect(res.headers.get("content-security-policy")).toContain(
      `connect-src 'self' ${new URL(process.env.TEREO_URL!).origin}`
    );
  });

  it("publishes the sign-in settings at /ui-config.json", async () => {
    const res = await api("GET", "/ui-config.json");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      tereoUrl: process.env.TEREO_URL,
      clientId: "exampleo-ui",
    });
  });

  it("answers a missing asset with a 404, not the app shell", async () => {
    const res = await api("GET", "/assets/missing.js");
    expect(res.status).toBe(404);
    expect(res.headers.get("content-type")).toContain("application/json");
  });

  it("leaves reserved paths to the API", async () => {
    const res = await api("GET", "/v1/not-a-route");
    expect(res.status).toBe(404);
    expect(res.headers.get("content-type")).toContain("application/json");
  });
});
