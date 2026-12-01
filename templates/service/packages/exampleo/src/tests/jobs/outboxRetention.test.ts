// @module-tag int
// @module-tag platform
// @module-tag job
import { runOutboxRetention } from "../../jobs/outboxRetention.js";
import { prisma } from "../../utils/db/prisma.js";
import { describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";

describe("runOutboxRetention", () => {
  it("deletes stale realtime hints and old dead-lettered outbox rows", async () => {
    const hint = await prisma.realtimeOutbox.create({
      data: {
        rooms: ["project:x"],
        message: { type: "project.changed", id: randomUUID() },
        createdAt: new Date(Date.now() - 2 * 3_600_000),
        // Claimed by a worker that never finished, so no relay takes it now.
        claimedAt: new Date(),
        claimedBy: "test",
      },
    });
    const dead = await prisma.coreOutbox.create({
      data: {
        id: randomUUID(),
        destination: "audit",
        payload: {},
        deadLetteredAt: new Date(Date.now() - 31 * 86_400_000),
      },
    });

    await runOutboxRetention();

    expect(await prisma.realtimeOutbox.count({ where: { id: hint.id } })).toBe(
      0
    );
    expect(await prisma.coreOutbox.count({ where: { id: dead.id } })).toBe(0);
  });
});
