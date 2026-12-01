import { runProjectActivityPartitions } from "./jobs/projectActivityPartitions.js";
import { cleanupIdempotencyKeys } from "./jobs/idempotencyKeyCleanup.js";
import { checkReadiness, readinessStatusCode } from "./utils/health.js";
import { runOutboxRetention } from "./jobs/outboxRetention.js";
import { relayRealtimeBatch } from "./jobs/realtimeRelay.js";
import { runHomepageCheck } from "./jobs/homepageCheck.js";
import { redis, socketChannelKey } from "./utils/redis.js";
import { createServer, type Server } from "node:http";
import { Emitter } from "@socket.io/redis-emitter";
import { logger } from "./utils/logger.js";
import type { Redis } from "ioredis";
import { hostname } from "node:os";
import env from "./env.js";

interface Job {
  name: string;
  intervalMs: number;
  run: () => Promise<unknown>;
}

const WORKER_ID = `${hostname()}:${process.pid}`;

let emitterClient: Redis | null = null;
const timers = new Set<NodeJS.Timeout>();
const inFlight = new Set<Promise<void>>();
let stopped = true;

// Each job waits for its own previous run, so a slow run never overlaps the next.
const schedule = (job: Job) => {
  const tick = () => {
    const running = job
      .run()
      .then(() => undefined)
      .catch((err: unknown) => {
        logger.error({ err, job: job.name }, "Job run failed");
      })
      .finally(() => {
        inFlight.delete(running);
        if (stopped) return;
        const timer = setTimeout(tick, job.intervalMs);
        timers.add(timer);
      });
    inFlight.add(running);
  };
  tick();
};

export const startWorker = async (): Promise<void> => {
  // The emitter publishes to the API pods' socket.io adapter; it needs a
  // connection of its own, as the shared one may be in subscriber mode.
  emitterClient = redis.duplicate();
  const emitter = new Emitter(emitterClient, { key: socketChannelKey() });
  stopped = false;
  schedule({
    name: "realtimeRelay",
    intervalMs: env.REALTIME_POLL_INTERVAL_MS,
    run: () => relayRealtimeBatch(emitter, WORKER_ID),
  });
  schedule({
    name: "idempotencyKeyCleanup",
    intervalMs: env.IDEMPOTENCY_CLEANUP_INTERVAL_MS,
    run: cleanupIdempotencyKeys,
  });
  schedule({
    name: "projectActivityPartitions",
    intervalMs: env.RETENTION_INTERVAL_MS,
    run: () => runProjectActivityPartitions(),
  });
  schedule({
    name: "outboxRetention",
    intervalMs: env.RETENTION_INTERVAL_MS,
    run: runOutboxRetention,
  });
  schedule({
    name: "homepageCheck",
    intervalMs: env.HOMEPAGE_CHECK_INTERVAL_MS,
    run: runHomepageCheck,
  });
  logger.info({ workerId: WORKER_ID }, "Worker started");
};

/** Stops scheduling and waits for the runs in flight. */
export const stopWorker = async (): Promise<void> => {
  stopped = true;
  for (const timer of timers) clearTimeout(timer);
  timers.clear();
  await Promise.allSettled([...inFlight]);
  if (emitterClient) {
    await emitterClient.quit().catch(() => emitterClient?.disconnect());
    emitterClient = null;
  }
};

let healthServer: Server | null = null;

// A worker serves no API, so its probes get a port of their own.
export const startWorkerHealth = (port: number): Promise<void> => {
  const server = createServer((req, res) => {
    const path = req.url?.split("?", 1)[0];
    const json = (status: number, body: unknown) =>
      res
        .writeHead(status, { "Content-Type": "application/json" })
        .end(JSON.stringify(body));
    if (req.method !== "GET") return json(405, { error: "method_not_allowed" });
    if (path === "/health/live") return json(200, { status: "ok" });
    if (path === "/health/ready" || path === "/health") {
      const readiness = checkReadiness();
      return json(readinessStatusCode(readiness), readiness);
    }
    json(404, { error: "not_found" });
  });
  healthServer = server;
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, () => {
      logger.info({ port }, "Worker health listening");
      resolve();
    });
  });
};

export const stopWorkerHealth = async (): Promise<void> => {
  const server = healthServer;
  healthServer = null;
  if (!server?.listening) return;
  await new Promise<void>((resolve) => server.close(() => resolve()));
};
