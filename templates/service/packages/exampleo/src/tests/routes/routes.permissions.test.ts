// @module-tag int
// @module-tag platform
// @module-tag security
import { PERMISSIONS } from "../../definitions/tereoDeclaration.js";
import { describe, expect, it } from "vitest";
import { api } from "../support/http.js";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { parse } from "yaml";
import {
  TEST_CLIENTS,
  type TestClientName,
} from "../support/pure/testClients.js";

interface Operation {
  security?: Record<string, string[]>[];
}

const spec = parse(
  readFileSync(
    new URL("../../../openapi/bundled-openapi.yaml", import.meta.url),
    "utf8"
  )
) as { paths: Record<string, Record<string, Operation>> };

const METHODS = ["get", "post", "put", "patch", "delete"];

// Every operation the spec documents, with the permission its BearerAuth
// scope names, "" for one any signed-in caller may use, or null for a public one.
const operations = Object.entries(spec.paths).flatMap(([path, item]) =>
  Object.entries(item)
    .filter(([method]) => METHODS.includes(method))
    .map(([method, op]) => {
      const scopes = op.security?.flatMap((s) => s.BearerAuth ?? []);
      return {
        method: method.toUpperCase(),
        path,
        url: path.replace(/\{[^}]+\}/g, randomUUID()),
        permission: op.security?.length === 0 ? null : (scopes?.[0] ?? ""),
      };
    })
);

const bodyFor = (method: string) => (method === "GET" ? undefined : {});

const holderOf = (permission: string): TestClientName => {
  const entry = Object.entries(TEST_CLIENTS).find(([, client]) =>
    (client.permissions as readonly string[]).includes(permission)
  );
  if (!entry) throw new Error(`No test client holds ${permission}`);
  return entry[0] as TestClientName;
};

describe("route auth, from the OpenAPI spec", () => {
  const secured = operations.filter((op) => !!op.permission);
  const signedIn = operations.filter((op) => op.permission === "");
  const open = operations.filter((op) => op.permission === null);

  it("finds the operations", () => {
    expect(secured.length).toBeGreaterThan(0);
    expect(open.map((op) => op.path).sort()).toEqual([
      "/health",
      "/health/live",
      "/health/ready",
      "/v1/status",
    ]);
  });

  it("finds the operations any signed-in caller may use", () => {
    expect(signedIn.map((op) => op.path)).toEqual(["/v1/me"]);
  });

  it.each(signedIn)("$method $path returns 401 without a token", async (op) => {
    expect((await api(op.method, op.url)).status).toBe(401);
  });

  it.each(signedIn)(
    "$method $path lets through a client with no permissions",
    async (op) => {
      const res = await api(op.method, op.url, { as: "none" });
      expect([401, 403]).not.toContain(res.status);
    }
  );

  it.each(secured)("$method $path names a declared permission", (op) => {
    expect(Object.values(PERMISSIONS)).toContain(op.permission);
  });

  it.each(secured)("$method $path returns 401 without a token", async (op) => {
    expect((await api(op.method, op.url)).status).toBe(401);
  });

  it.each(secured)(
    "$method $path returns 403 for a client with no permissions",
    async (op) => {
      const res = await api(op.method, op.url, {
        as: "none",
        body: bodyFor(op.method),
      });
      expect(res.status).toBe(403);
    }
  );

  it.each(secured)(
    "$method $path lets through a client holding exactly its permission",
    async (op) => {
      const res = await api(op.method, op.url, {
        as: holderOf(op.permission!),
        body: bodyFor(op.method),
      });
      expect([401, 403]).not.toContain(res.status);
    }
  );

  it.each(open)("$method $path answers without a token", async (op) => {
    expect([401, 403]).not.toContain((await api(op.method, op.url)).status);
  });
});
