// @module-tag int
// @module-tag platform
import { RATE_LIMIT_KEY_PREFIX } from "../../middleware/rateLimit.js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { userIdOf } from "../support/principals.js";
import { api } from "../support/http.js";
import { Redis } from "ioredis";

describe("rate limits", () => {
  let redis: Redis;
  let key: string;

  beforeAll(async () => {
    redis = new Redis(process.env.REDIS_URL!);
    key = `${RATE_LIMIT_KEY_PREFIX}:user:${await userIdOf("none")}`;
  });

  afterAll(async () => {
    await redis.del(key);
    redis.disconnect();
  });

  it("refuses a caller over its budget, counted in Redis across pods", async () => {
    // As if other pods had spent the caller's whole budget this second.
    await redis.set(key, 1_000_000, "PX", 5000);

    const res = await api("GET", "/v1/projects", { as: "none" });

    expect(res.status).toBe(429);
    expect(res.body).toMatchObject({ error: "too_many_requests" });
    expect(Number(res.headers.get("retry-after"))).toBeGreaterThan(0);
  });
});
