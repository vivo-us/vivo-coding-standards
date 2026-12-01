import { redis, socketChannelKey } from "./redis.js";
import { logger } from "./logger.js";
import type { Redis } from "ioredis";

type Listener = (key: string) => void;

const listeners = new Map<string, Listener[]>();
let subscriber: Redis | null = null;

// Carries the database index for the same reason socket channels do.
const channelOf = (cache: string) =>
  `${socketChannelKey().replace(/socket\.io$/, "cache")}:${cache}`;

/** Drops `key` from `cache` on every pod that registered it, this one included. */
export const invalidate = async (cache: string, key: string): Promise<void> => {
  for (const listener of listeners.get(cache) ?? []) listener(key);
  try {
    await redis.publish(channelOf(cache), key);
  } catch (err) {
    // The other pods keep their copy until it expires.
    logger.warn({ err, cache }, "Cache invalidation broadcast failed");
  }
};

/** Runs `listener` for each key another pod (or this one) invalidates in `cache`. */
export const onInvalidate = (cache: string, listener: Listener): void => {
  listeners.set(cache, [...(listeners.get(cache) ?? []), listener]);
  void subscriber?.subscribe(channelOf(cache));
};

export const startCacheBroadcast = async (): Promise<void> => {
  if (subscriber) return;
  // A subscribed connection can run no other command, so it is a client of its own.
  const client = redis.duplicate();
  client.on("error", (err) =>
    logger.error({ err }, "Cache broadcast Redis error")
  );
  client.on("message", (channel: string, key: string) => {
    for (const [cache, registered] of listeners) {
      if (channelOf(cache) !== channel) continue;
      for (const listener of registered) listener(key);
    }
  });
  subscriber = client;
  const channels = [...listeners.keys()].map(channelOf);
  if (channels.length > 0) await client.subscribe(...channels);
};

export const stopCacheBroadcast = async (): Promise<void> => {
  const client = subscriber;
  subscriber = null;
  await client?.quit().catch(() => client.disconnect());
};
