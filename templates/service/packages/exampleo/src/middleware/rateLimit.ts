import { RateLimiterRedis, RateLimiterRes } from "rate-limiter-flexible";
import { withinRedisTimeout } from "../utils/redisTimeout.js";
import { TooManyRequestsError } from "../utils/errors.js";
import type { Request, RequestHandler } from "express";
import { logger } from "../utils/logger.js";
import { redis } from "../utils/redis.js";
import { callerOf } from "./auth.js";
import env from "../env.js";

export const RATE_LIMIT_KEY_PREFIX = "exampleo:rl";

// The counters live in Redis, so every pod spends the same budget.
const limiter = (name: string, points: number) =>
  new RateLimiterRedis({
    storeClient: redis,
    keyPrefix: `${RATE_LIMIT_KEY_PREFIX}:${name}`,
    points,
    duration: 1,
  });

const limit =
  (
    limiterOf: () => RateLimiterRedis,
    keyOf: (req: Request) => string
  ): RequestHandler =>
  async (req, _res, next) => {
    try {
      await withinRedisTimeout(limiterOf().consume(keyOf(req)));
    } catch (err) {
      if (err instanceof RateLimiterRes) {
        throw new TooManyRequestsError(Math.ceil(err.msBeforeNext / 1000));
      }
      // A Redis outage must not take the API down with it.
      logger.warn({ err }, "Rate limiter unavailable; request let through");
    }
    next();
  };

let byIp: RateLimiterRedis | null = null;
let byCaller: RateLimiterRedis | null = null;

export const rateLimitPreAuth = limit(
  () => (byIp ??= limiter("ip", env.RATE_LIMIT_PRE_AUTH_PER_SECOND)),
  (req) => req.ip ?? "unknown"
);

export const rateLimitCaller = limit(
  () => (byCaller ??= limiter("user", env.RATE_LIMIT_PER_SECOND)),
  (req) => callerOf(req).userId
);
