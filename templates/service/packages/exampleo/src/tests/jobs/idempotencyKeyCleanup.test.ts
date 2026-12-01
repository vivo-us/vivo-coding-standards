// @module-tag int
// @module-tag platform
// @module-tag job
import { prisma } from "../../utils/db/prisma.js";
import { describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import {
  cleanupIdempotencyKeys,
  IDEMPOTENCY_CLEANUP_LOCK,
} from "../../jobs/idempotencyKeyCleanup.js";

const insertExpired = async () => {
  const key = randomUUID();
  await prisma.idempotencyKey.create({
    data: {
      userId: randomUUID(),
      key,
      method: "POST",
      path: "/v1/projects",
      requestHash: "0".repeat(64),
      statusCode: 201,
      responseBody: {},
      expiresAt: new Date(Date.now() - 1000),
    },
  });
  return key;
};

const exists = async (key: string) =>
  (await prisma.idempotencyKey.count({ where: { key } })) > 0;

describe("cleanupIdempotencyKeys", () => {
  it("deletes expired keys", async () => {
    const key = await insertExpired();
    expect(await cleanupIdempotencyKeys()).toBeGreaterThanOrEqual(1);
    expect(await exists(key)).toBe(false);
  });

  it("skips the run while another pod holds the job's lock", async () => {
    const key = await insertExpired();
    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${IDEMPOTENCY_CLEANUP_LOCK}))`;
      expect(await cleanupIdempotencyKeys()).toBeNull();
    });
    expect(await exists(key)).toBe(true);
    await cleanupIdempotencyKeys();
  });
});
