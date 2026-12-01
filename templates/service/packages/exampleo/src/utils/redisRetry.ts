import { logger } from "./logger.js";

const MAX_DELAY_MS = 5000;
const WARN_EVERY = 10;

// Never gives up: returning null would end the connection for good after a
// blip. quit() still closes it, as ioredis skips the strategy then.
export const redisRetryStrategy = (times: number): number => {
  if (times % WARN_EVERY === 0) {
    logger.warn({ attempts: times }, "Redis still reconnecting");
  }
  return Math.min(times * 200, MAX_DELAY_MS);
};
