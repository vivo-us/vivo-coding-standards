// @module-tag int
// @module-tag realtime
// @module-tag job
import { withTransaction } from "../../utils/transaction.js";
import type { RealtimeMessage } from "@exampleo-io/sdk";
import { publish } from "../../utils/realtime.js";
import { describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import {
  relayRealtimeBatch,
  type RoomEmitter,
} from "../../jobs/realtimeRelay.js";

const recorder = () => {
  const sent: { rooms: string[]; message: RealtimeMessage }[] = [];
  const emitter: RoomEmitter = {
    to: (rooms) => ({
      emit: (_event, message) => sent.push({ rooms, message }),
    }),
  };
  return { sent, emitter };
};

describe("relayRealtimeBatch", () => {
  it("sends each message once while several workers relay at the same time", async () => {
    const ids: string[] = Array.from({ length: 150 }, () => randomUUID());
    await withTransaction(async (tx) => {
      for (const id of ids) {
        await publish(tx, [`project:${id}`], { type: "project.changed", id });
      }
    });
    const workers = [recorder(), recorder(), recorder()];

    await Promise.all(
      workers.map((w, i) => relayRealtimeBatch(w.emitter, `test-worker-${i}`))
    );

    const sent = workers.flatMap((w) => w.sent.map((s) => s.message.id));
    const ours = sent.filter((id) => ids.includes(id));
    expect(new Set(ours).size).toBe(ours.length);
  });
});
