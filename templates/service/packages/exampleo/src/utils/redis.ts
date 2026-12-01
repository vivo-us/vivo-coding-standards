import { redisRetryStrategy } from "./redisRetry.js";
import { logger } from "./logger.js";
import { Redis } from "ioredis";
import env from "../env.js";

// A stalled Redis must not hang a request: a command fails after this long.
export const REDIS_COMMAND_TIMEOUT_MS = 1000;

// Connects in initializeRedis(), not on import, so importing it opens nothing.
// A command queued while Redis is unreachable was never sent, so it may wait
// out a few reconnects; one in flight when the connection drops may already
// have run, so it fails rather than being sent again.
export const redis = new Redis(env.REDIS_URL, {
  lazyConnect: true,
  commandTimeout: REDIS_COMMAND_TIMEOUT_MS,
  maxRetriesPerRequest: 3,
  autoResendUnfulfilledCommands: false,
  retryStrategy: redisRetryStrategy,
});

redis.on("error", (err) => {
  logger.error({ err }, "Redis client error");
});

export const initializeRedis = async (): Promise<void> => {
  if (redis.status === "wait" || redis.status === "end") await redis.connect();
  await redis.ping();
};

export const closeRedis = async (): Promise<void> => {
  if (redis.status !== "ready") {
    redis.disconnect();
    return;
  }
  await redis.quit();
};

// Pub/sub channels ignore the database index, so the key carries it: two
// deployments sharing one Redis server must not hear each other's broadcasts.
export const socketChannelKey = (): string =>
  `exampleo:${redis.options.db ?? 0}:socket.io`;
