// @module-tag int
// @module-tag projects
import { outboxRowPending, outboxRowsFor } from "../../support/outboxLog.js";
import { describe, expect, it } from "vitest";
import { api } from "../../support/http.js";
import { randomUUID } from "node:crypto";

const DELIVERY_TIMEOUT_MS = 20_000;

describe("outbox delivery to Tereo", () => {
  it("hands a new project's audit entry and event to Tereo, which accepts them", async () => {
    const res = await api<{ id: string }>("POST", "/v1/projects", {
      as: "writer",
      body: { name: `Delivered ${randomUUID()}` },
    });
    const rows = await outboxRowsFor(res.body.id);
    expect(rows).toHaveLength(2);

    // The reaper deletes a row only once Tereo has taken it; a refused one is
    // dead-lettered and kept.
    const deadline = Date.now() + DELIVERY_TIMEOUT_MS;
    for (const row of rows) {
      while (await outboxRowPending(row.id)) {
        if (Date.now() > deadline) {
          throw new Error(
            `outbox row ${row.id} (${row.destination}) was not delivered`
          );
        }
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
    }
  });
});
