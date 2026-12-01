// @module-tag unit
// @module-tag platform
import { isReservedPath, RESERVED_PREFIXES } from "../../utils/ui.js";
import { describe, expect, it } from "vitest";

describe("isReservedPath", () => {
  it.each([
    ["/v1", true],
    ["/v1/projects", true],
    ["/V1/projects", true],
    ["/health", true],
    ["/ws", true],
    ["/projects", false],
    ["/v1x", false],
    ["/", false],
  ])("%s → %s", (path, expected) => {
    expect(isReservedPath(path)).toBe(expected);
  });

  it("reserves the API, the health checks and the socket path", () => {
    expect(RESERVED_PREFIXES).toEqual(["/v1", "/health", "/ws"]);
  });
});
