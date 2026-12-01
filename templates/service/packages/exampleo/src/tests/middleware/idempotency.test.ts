// @module-tag int
// @module-tag projects
import { getClientToken } from "../support/principals.js";
import { outboxRowsFor } from "../support/outboxLog.js";
import type { Project } from "@exampleo-io/sdk";
import { describe, expect, it } from "vitest";
import { baseUrl } from "../support/http.js";
import { randomUUID } from "node:crypto";

const post = async (path: string, key: string, body: unknown = {}) => {
  const res = await fetch(`${baseUrl()}${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${await getClientToken("archiver")}`,
      "Content-Type": "application/json",
      "Idempotency-Key": key,
    },
    body: JSON.stringify(body),
  });
  return { status: res.status, headers: res.headers, body: await res.json() };
};

describe("Idempotency-Key", () => {
  it("answers a retry with the first response, and makes the change once", async () => {
    const key = randomUUID();
    const body = { name: `Idempotent ${randomUUID()}` };

    const first = await post("/v1/projects", key, body);
    const retry = await post("/v1/projects", key, body);

    expect(first.status).toBe(201);
    expect(retry.status).toBe(201);
    expect(retry.body).toEqual(first.body);
    expect(retry.headers.get("idempotent-replayed")).toBe("true");
    expect(await outboxRowsFor((first.body as Project).id)).toHaveLength(2);
  });

  it("replays an error response too", async () => {
    const created = await post("/v1/projects", randomUUID(), {
      name: `Archive twice ${randomUUID()}`,
    });
    const path = `/v1/projects/${(created.body as Project).id}/archive`;
    await post(path, randomUUID());
    const key = randomUUID();

    const first = await post(path, key);
    const retry = await post(path, key);

    expect([first.status, retry.status]).toEqual([409, 409]);
    expect(retry.headers.get("idempotent-replayed")).toBe("true");
  });

  it("refuses the same key with a different request", async () => {
    const key = randomUUID();
    await post("/v1/projects", key, { name: `One ${randomUUID()}` });
    const res = await post("/v1/projects", key, {
      name: `Two ${randomUUID()}`,
    });
    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ error: "idempotency_key_reused" });
  });

  it("creates twice without a key", async () => {
    const name = `Twice ${randomUUID()}`;
    const token = await getClientToken("writer");
    const create = () =>
      fetch(`${baseUrl()}/v1/projects`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name }),
      }).then((r) => r.json() as Promise<Project>);
    const [a, b] = [await create(), await create()];
    expect(a.id).not.toBe(b.id);
  });

  it("refuses a malformed key", async () => {
    const res = await post("/v1/projects", "x".repeat(256), { name: "x" });
    expect(res.status).toBe(400);
  });
});
