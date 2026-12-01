// @module-tag unit
// @module-tag platform
import { exporterConfigured, isHealthProbe } from "../../telemetry/index.js";
import { describe, expect, it } from "vitest";

describe("exporterConfigured", () => {
  it.each([
    [{}, false],
    [{ OTEL_EXPORTER_OTLP_ENDPOINT: " " }, false],
    [{ OTEL_EXPORTER_OTLP_ENDPOINT: "http://collector:4318" }, true],
    [{ OTEL_EXPORTER_OTLP_TRACES_ENDPOINT: "http://collector:4318" }, true],
  ])("%j → %s", (env, expected) => {
    expect(exporterConfigured(env)).toBe(expected);
  });
});

describe("isHealthProbe", () => {
  it.each([
    ["/health", true],
    ["/HEALTH?x=1", true],
    ["/v1/projects", false],
    [undefined, false],
  ])("%s → %s", (url, expected) => {
    expect(isHealthProbe(url)).toBe(expected);
  });
});
