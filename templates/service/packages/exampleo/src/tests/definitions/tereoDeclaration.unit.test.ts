// @module-tag unit
// @module-tag platform
import { buildTestProvisioningDocument } from "../support/pure/testClients.js";
import { EVENT_TYPES } from "@exampleo-io/sdk";
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  buildTereoDocument,
  PERMISSIONS,
} from "../../definitions/tereoDeclaration.js";

const read = (path: string): unknown =>
  JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));

const { version } = read("../../../package.json") as { version: string };

describe("buildTereoDocument", () => {
  it("matches the committed tereo-provisioning.json (npm run tereo:provisioning)", () => {
    expect(read("../../../tereo-provisioning.json")).toEqual(
      buildTereoDocument(version)
    );
  });

  it("matches the committed test provisioning document (npm run tereo:provisioning)", () => {
    expect(read("../fixtures/tereo-test-provisioning.json")).toEqual(
      buildTestProvisioningDocument()
    );
  });

  it("names every permission under the service", () => {
    for (const name of Object.values(PERMISSIONS)) {
      expect(name).toMatch(
        /^exampleo\.[a-z_]+\.(read|write|archive|delete|admin)$/
      );
    }
  });

  it("declares every event type the SDK exports", () => {
    const declared = buildTereoDocument(version).service?.eventTypes?.map(
      (e) => e.eventType
    );
    expect(declared).toEqual([...EVENT_TYPES]);
  });
});
