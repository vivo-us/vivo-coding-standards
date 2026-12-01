// @module-tag int
// @module-tag projects
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { TEST_CLIENTS } from "../../support/pure/testClients.js";
import { getClientToken } from "../../support/principals.js";
import { baseUrl } from "../../support/http.js";
import { randomUUID } from "node:crypto";
import { Redis } from "ioredis";
import {
  createExampleoClient,
  ExampleoError,
  type ExampleoClient,
} from "@exampleo-io/sdk";

describe("@exampleo-io/sdk against the server", () => {
  let redis: Redis;
  let client: ExampleoClient;

  beforeAll(async () => {
    redis = new Redis(process.env.REDIS_URL!, { maxRetriesPerRequest: null });
    const writer = TEST_CLIENTS.writer;
    client = createExampleoClient({
      url: baseUrl(),
      tereoUrl: process.env.TEREO_URL!,
      clientId: writer.clientId,
      clientSecret: process.env[writer.secretFrom]!,
      redis,
      requestHandlerKey: process.env.REQUEST_HANDLER_KEY!,
    });
    await client.start();
  });

  afterAll(async () => {
    await client.stop();
    redis.disconnect();
  });

  it("creates, reads, updates and lists with the client's own credentials", async () => {
    const created = await client.projects.create({
      name: `SDK ${randomUUID()}`,
    });
    expect(await client.projects.get(created.id)).toEqual(created);

    const updated = await client.projects.update(created.id, {
      description: "From the SDK",
    });
    expect(updated.description).toBe("From the SDK");

    const page = await client.projects.list({ limit: 100 });
    expect(page.data.map((p) => p.id)).toContain(created.id);
  });

  it("reads the public status without a token", async () => {
    expect(await client.status.get()).toMatchObject({ service: "exampleo" });
  });

  it("calls with another caller's token through withToken", async () => {
    const reader = client.withToken(await getClientToken("reader"));
    await expect(
      reader.projects.create({ name: "Refused" })
    ).rejects.toMatchObject({
      status: 403,
      code: "forbidden",
    });
  });

  it("throws ExampleoError with the server's code", async () => {
    const err = await client.projects
      .get(randomUUID())
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ExampleoError);
    expect(err).toMatchObject({ status: 404, code: "not_found" });
  });
});
