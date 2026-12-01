import { createCoreClient, type CoreClient } from "@tereo-io/sdk";
import { inTransaction } from "./transaction.js";
import { EVENT_TYPES } from "@exampleo-io/sdk";
import { prisma } from "./db/prisma.js";
import { logger } from "./logger.js";
import { redis } from "./redis.js";
import env from "../env.js";

let client: CoreClient | null = null;

// The outbox is left out: it writes on the caller's transaction, not to Tereo.
const NETWORK_CLIENTS = new Set<PropertyKey>([
  "auth",
  "files",
  "webhooks",
  "audit",
  "notifications",
  "guests",
]);

// A call to Tereo inside a transaction would hold its row locks and its
// connection for the round trip.
const refuseInTransaction = <T extends object>(name: string, target: T): T =>
  new Proxy(target, {
    get(t, prop, receiver) {
      const value: unknown = Reflect.get(t, prop, receiver);
      if (typeof value !== "function") return value;
      return (...args: unknown[]) => {
        if (inTransaction()) {
          throw new Error(
            `tereo ${name}.${String(prop)}() called inside a transaction`
          );
        }
        return (value as (...a: unknown[]) => unknown).apply(t, args);
      };
    },
  });

export const getTereo = (): CoreClient => {
  if (!client) throw new Error("Tereo client is not initialized");
  return client;
};

export const initializeTereo = async (): Promise<void> => {
  if (client) return;
  const created = createCoreClient({
    service: "exampleo",
    url: env.TEREO_URL,
    clientId: env.TEREO_CLIENT_ID,
    clientSecret: env.TEREO_CLIENT_SECRET,
    requestHandlerKey: env.REQUEST_HANDLER_KEY,
    redis,
    eventTypes: [...EVENT_TYPES],
    auth: {
      introspectionCacheTtlSeconds: env.TEREO_INTROSPECTION_CACHE_SECONDS,
    },
    outbox: {
      db: prisma,
      table: "core.core_outbox",
      dispatch: env.ROLE !== "api",
    },
  });
  const guarded = new Map<PropertyKey, object>();
  for (const name of NETWORK_CLIENTS) {
    const part = Reflect.get(created, name) as object;
    guarded.set(name, refuseInTransaction(String(name), part));
  }
  client = new Proxy(created, {
    get: (t, prop, receiver) =>
      guarded.get(prop) ?? Reflect.get(t, prop, receiver),
  });
  await client.start();
  logger.info({ url: env.TEREO_URL }, "Tereo client started");
};

export const stopTereo = async (): Promise<void> => {
  if (!client) return;
  const closing = client;
  client = null;
  await closing.stop();
};
