import { initTelemetry, shutdownTelemetry } from "./index.js";
import { readFileSync } from "node:fs";

// Loaded with `node --import`, before any app module, so the instrumentations
// patch http, express, pg and ioredis before those load. It runs before
// preload.ts, so only the real environment is seen here, not .env.
process.env.OTEL_LOGS_EXPORTER ??= "none";
process.env.OTEL_METRICS_EXPORTER ??= "none";

const { version } = JSON.parse(
  readFileSync(new URL("../../package.json", import.meta.url), "utf8")
) as { version: string };

initTelemetry({
  serviceName: process.env.OTEL_SERVICE_NAME ?? "exampleo",
  serviceVersion: version,
});

process.once("beforeExit", () => void shutdownTelemetry());
