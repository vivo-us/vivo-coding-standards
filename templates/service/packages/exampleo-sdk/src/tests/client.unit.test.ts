import { afterAll, beforeAll, describe, expect, it } from "vitest";
import RequestHandler, { memoryBackend } from "@dianemo/core";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import {
  createExampleoClient,
  ExampleoError,
  type ExampleoClient,
} from "../index.js";

interface Seen {
  method: string;
  url: string;
  authorization?: string;
  requestId?: string;
  body: string;
}

// One loopback server plays both Tereo's token endpoint and Exampleo's API.
const seen: Seen[] = [];
let server: Server;
let url: string;
let handler: RequestHandler;
let client: ExampleoClient;

const PROJECT = {
  id: "01937c5e-8f2a-7b3c-9d4e-5f6a7b8c9d0e",
  name: "Apollo",
};

const ME = {
  id: "01937c5e-0000-7000-8000-000000000001",
  name: "Ada",
  email: "ada@example.com",
  organizationId: "01937c5e-0000-7000-8000-000000000002",
  permissions: ["exampleo.projects.read"],
};

beforeAll(async () => {
  server = createServer((req, res) => {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      seen.push({
        method: req.method ?? "",
        url: req.url ?? "",
        authorization: req.headers.authorization,
        requestId: req.headers["x-request-id"] as string | undefined,
        body,
      });
      const json = (status: number, payload: unknown) => {
        res.writeHead(status, { "Content-Type": "application/json" });
        res.end(JSON.stringify(payload));
      };
      if (req.url === "/oauth/token") {
        return json(200, {
          access_token: "service-token",
          token_type: "Bearer",
          expires_in: 3600,
        });
      }
      if (req.url === "/v1/me") {
        return json(200, ME);
      }
      if (req.url === "/v1/status") {
        return json(200, { service: "exampleo", version: "1.0.0" });
      }
      if (req.url?.startsWith(`/v1/projects/${PROJECT.id}`)) {
        return json(200, PROJECT);
      }
      if (req.url?.startsWith("/v1/projects/")) {
        return json(404, {
          error: "not_found",
          error_description: "Project not found",
        });
      }
      if (req.url?.startsWith("/v1/projects")) {
        return json(req.method === "POST" ? 201 : 200, {
          data: [PROJECT],
          hasMore: false,
          limit: 25,
          nextCursor: null,
          prevCursor: null,
        });
      }
      json(404, { error: "not_found", error_description: "Not found" });
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  handler = new RequestHandler({
    key: "unit-request-handler-key-0123456789abcdef",
    backend: memoryBackend(),
  });
  client = createExampleoClient({
    url,
    tereoUrl: url,
    clientId: "exampleo-test",
    clientSecret: "secret",
    handler,
    getRequestId: () => "req-1",
  });
  await client.start();
});

afterAll(async () => {
  await client.stop();
  await handler.stop();
  await new Promise((resolve) => server.close(resolve));
});

const last = (path: string) =>
  [...seen].reverse().find((s) => s.url.startsWith(path))!;

describe("createExampleoClient", () => {
  it("calls with a client_credentials token from Tereo", async () => {
    expect(await client.projects.get(PROJECT.id)).toEqual(PROJECT);
    expect(seen.some((s) => s.url === "/oauth/token")).toBe(true);
    expect(last(`/v1/projects/${PROJECT.id}`)).toMatchObject({
      method: "GET",
      authorization: "Bearer service-token",
      requestId: "req-1",
    });
  });

  it("sends list options as the query", async () => {
    await client.projects.list({ limit: 5, includeArchived: true });
    expect(last("/v1/projects?").url).toBe(
      "/v1/projects?limit=5&includeArchived=true"
    );
  });

  it("sends filters as filter[<key>]", async () => {
    await client.projects.list({
      sort: "name",
      filter: { name: "an", name_op: "contains" },
    });
    expect(last("/v1/projects?").url).toBe(
      "/v1/projects?sort=name&filter%5Bname%5D=an&filter%5Bname_op%5D=contains"
    );
  });

  it("calls with a person's token through withToken", async () => {
    await client.withToken("person-token").projects.archive(PROJECT.id);
    expect(last(`/v1/projects/${PROJECT.id}/archive`)).toMatchObject({
      method: "POST",
      authorization: "Bearer person-token",
    });
  });

  it("reads the caller with a person's token", async () => {
    expect(await client.withToken("person-token").me.get()).toEqual(ME);
    expect(last("/v1/me").authorization).toBe("Bearer person-token");
  });

  it("reads the status without a token", async () => {
    expect(await client.status.get()).toEqual({
      service: "exampleo",
      version: "1.0.0",
    });
    expect(last("/v1/status").authorization).toBeUndefined();
  });

  it("throws ExampleoError with the server's code", async () => {
    const err = await client.projects
      .get("01937c5e-0000-7000-8000-000000000000")
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ExampleoError);
    expect(err).toMatchObject({ status: 404, code: "not_found" });
  });

  it("refuses a path segment that would change the path", async () => {
    await expect(client.projects.get("..")).rejects.toMatchObject({
      code: "invalid_input",
    });
  });
});
