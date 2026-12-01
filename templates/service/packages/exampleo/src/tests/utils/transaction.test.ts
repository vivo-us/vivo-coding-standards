// @module-tag int
// @module-tag platform
import { TEST_ORGANIZATION_ID } from "../support/pure/testClients.js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { initializeTereo, getTereo } from "../../utils/tereo.js";
import { withTransaction } from "../../utils/transaction.js";
import { outboxRowsFor } from "../support/outboxLog.js";
import { initializeRedis } from "../../utils/redis.js";
import { audit, emit } from "../../utils/outbox.js";
import { closeRedis } from "../../utils/redis.js";
import { stopTereo } from "../../utils/tereo.js";
import { randomUUID } from "node:crypto";
import db from "../../utils/db/index.js";

const ACTOR = "00000000-0000-7000-8000-000000000001";

describe("withTransaction", () => {
  beforeAll(async () => {
    await initializeRedis();
    await initializeTereo();
  });
  afterAll(async () => {
    await stopTereo();
    await closeRedis();
  });

  it("refuses a call to Tereo inside the transaction", async () => {
    await expect(
      withTransaction(() => getTereo().auth.introspectToken("anything"))
    ).rejects.toThrow("inside a transaction");
  });

  it("leaves neither the row nor its outbox records when it rolls back", async () => {
    const name = `Rolled back ${randomUUID()}`;
    let createdId = "";
    await expect(
      withTransaction(async (tx) => {
        const created = await db.projects.create(
          {
            organizationId: TEST_ORGANIZATION_ID,
            name,
            description: null,
            homepageUrl: null,
            createdBy: ACTOR,
          },
          tx
        );
        createdId = created.id;
        await audit(tx, {
          userId: ACTOR,
          organizationId: TEST_ORGANIZATION_ID,
          action: "CREATE",
          entityType: "Project",
          entityId: created.id,
        });
        await emit(tx, {
          organizationId: TEST_ORGANIZATION_ID,
          eventType: "exampleo.project.created",
          entityType: "Project",
          entityId: created.id,
          data: { id: created.id },
        });
        throw new Error("abort");
      })
    ).rejects.toThrow("abort");

    expect(createdId).not.toBe("");
    expect(
      await db.projects.findInOrganization(createdId, TEST_ORGANIZATION_ID)
    ).toBeNull();
    expect(await outboxRowsFor(createdId)).toEqual([]);
  });
});
