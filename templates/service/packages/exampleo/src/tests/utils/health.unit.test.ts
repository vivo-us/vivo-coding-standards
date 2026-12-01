// @module-tag unit
// @module-tag platform
import { checkReadiness, readinessStatusCode } from "../../utils/health.js";
import { markStarted, startDraining } from "../../utils/lifecycle.js";
import { describe, expect, it } from "vitest";

describe("checkReadiness", () => {
  it("fails while starting, passes once started, and fails again while draining", () => {
    const starting = checkReadiness();
    expect(starting).toEqual({ status: "starting" });
    expect(readinessStatusCode(starting)).toBe(503);

    markStarted();
    const ready = checkReadiness();
    expect(ready).toEqual({ status: "ok" });
    expect(readinessStatusCode(ready)).toBe(200);

    startDraining();
    const draining = checkReadiness();
    expect(draining).toEqual({ status: "draining" });
    expect(readinessStatusCode(draining)).toBe(503);
  });
});
