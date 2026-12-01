import "./preload.js";
import { markStarted, startDraining } from "./utils/lifecycle.js";
import { closeRedis, initializeRedis } from "./utils/redis.js";
import { initializeTereo, stopTereo } from "./utils/tereo.js";
import { maintainPartitions } from "./utils/partitions.js";
import { disconnectDatabase } from "./utils/db/prisma.js";
import { shutdownTelemetry } from "./telemetry/index.js";
import { tuneHttpServer } from "./utils/httpServer.js";
import { createServer, type Server } from "node:http";
import { logger } from "./utils/logger.js";
import env from "./env.js";
import {
  startCacheBroadcast,
  stopCacheBroadcast,
} from "./utils/cacheBroadcast.js";
import {
  closeSockets,
  attachSockets,
  drainSockets,
} from "./websocket/index.js";
import {
  startWorker,
  startWorkerHealth,
  stopWorker,
  stopWorkerHealth,
} from "./worker.js";

const runsApi = env.ROLE === "all" || env.ROLE === "api";
const runsWorker = env.ROLE === "all" || env.ROLE === "worker";

export interface ServerInstance {
  start(): Promise<void>;
  stop(): Promise<void>;
}

export const createAppServer = (port: number = env.PORT): ServerInstance => {
  let server: Server | null = null;

  // Stops accepting connections and waits for the requests in flight; the
  // process-wide deadline in main cuts off any that outlast it.
  const closeHttp = async () => {
    const closing = server;
    server = null;
    if (!closing?.listening) return;
    const closed = new Promise<void>((resolve) =>
      closing.close(() => resolve())
    );
    closing.closeIdleConnections();
    await closed;
  };

  return {
    async start() {
      await initializeRedis();
      await initializeTereo();
      if (runsApi) {
        // Every write records activity, which fails without this month's
        // partition, so the API waits for it rather than for the worker.
        await maintainPartitions(
          new Date(),
          env.PROJECT_ACTIVITY_RETENTION_MONTHS,
          { wait: true }
        );
        await startCacheBroadcast();
        // Imported once Redis and Tereo are up: the routes resolve both.
        const { default: app } = await import("./app.js");
        const listening = createServer(app);
        tuneHttpServer(listening);
        attachSockets(listening);
        server = listening;
        await new Promise<void>((resolve, reject) => {
          listening.once("error", reject);
          listening.listen(port, () => {
            listening.off("error", reject);
            resolve();
          });
        });
        logger.info({ port, role: env.ROLE }, "Exampleo listening");
      }
      if (runsWorker) await startWorker();
      if (env.ROLE === "worker")
        await startWorkerHealth(env.WORKER_HEALTH_PORT);
      markStarted();
    },

    async stop() {
      startDraining();
      // Every step runs even when one fails, so Postgres and Redis are always released.
      const steps: [string, () => Promise<void>][] = [
        ["sockets", drainSockets],
        ["http", closeHttp],
        ["worker", stopWorker],
        ["socket adapter", closeSockets],
        ["cache broadcast", stopCacheBroadcast],
        ["tereo", stopTereo],
        ["worker health", stopWorkerHealth],
        ["redis", closeRedis],
        ["database", disconnectDatabase],
        ["telemetry", shutdownTelemetry],
      ];
      for (const [step, run] of steps) {
        try {
          await run();
        } catch (err) {
          logger.error({ err, step }, "Shutdown step failed");
        }
      }
    },
  };
};

if (import.meta.url === `file://${process.argv[1]}`) {
  const appServer = createAppServer();
  let stopping = false;
  const shutdown = async (signal: string, code: number) => {
    if (stopping) return;
    stopping = true;
    logger.info({ signal }, "Shutting down");
    setTimeout(() => {
      logger.error("Shutdown timed out; exiting");
      process.exit(1);
    }, env.SHUTDOWN_TIMEOUT_SECONDS * 1000).unref();
    await appServer.stop();
    process.exit(code);
  };
  process.on("SIGTERM", () => void shutdown("SIGTERM", 0));
  process.on("SIGINT", () => void shutdown("SIGINT", 0));

  appServer.start().catch((err: unknown) => {
    logger.fatal({ err }, "Failed to start");
    void shutdown("startup failure", 1);
  });
}
