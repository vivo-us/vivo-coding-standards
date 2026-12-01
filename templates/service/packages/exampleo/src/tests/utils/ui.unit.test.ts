// @module-tag unit
// @module-tag platform
import { describe, expect, it } from "vitest";
import {
  isReservedPath,
  RESERVED_PREFIXES,
  uiConfig,
  uiCspDirectives,
} from "../../utils/ui.js";

describe("isReservedPath", () => {
  it.each([
    ["/v1", true],
    ["/v1/projects", true],
    ["/V1/projects", true],
    ["/health", true],
    ["/ws", true],
    ["/assets/app.js", true],
    ["/ui-config.json", true],
    ["/projects", false],
    ["/v1x", false],
    ["/", false],
  ])("%s → %s", (path, expected) => {
    expect(isReservedPath(path)).toBe(expected);
  });

  it("reserves the API, the health checks, the socket path, the build's assets and the UI's config", () => {
    expect(RESERVED_PREFIXES).toEqual([
      "/v1",
      "/health",
      "/ws",
      "/assets",
      "/ui-config.json",
    ]);
  });
});

describe("uiConfig", () => {
  it("publishes the login client and where browsers reach Tereo", () => {
    expect(uiConfig()).toEqual({
      tereoUrl: "http://127.0.0.1:1",
      clientId: "exampleo-ui",
    });
  });
});

describe("uiCspDirectives", () => {
  it("lets the page call Tereo and open its socket", () => {
    expect(uiCspDirectives()["connect-src"]).toEqual([
      "'self'",
      "http://127.0.0.1:1",
      "ws://127.0.0.1:1",
    ]);
  });

  it("does not upgrade requests to an http Tereo", () => {
    expect(uiCspDirectives()).not.toHaveProperty("upgrade-insecure-requests");
  });
});
