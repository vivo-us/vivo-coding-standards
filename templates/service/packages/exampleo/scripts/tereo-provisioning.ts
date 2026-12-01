import { buildTestProvisioningDocument } from "../src/tests/support/pure/testClients.ts";
import { buildTereoDocument } from "../src/definitions/tereoDeclaration.ts";
import { readFileSync, writeFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const { version } = JSON.parse(
  readFileSync(new URL("package.json", root), "utf8")
);

const write = (path: string, document: unknown) =>
  writeFileSync(new URL(path, root), `${JSON.stringify(document, null, 2)}\n`);

write("tereo-provisioning.json", buildTereoDocument(version));
write(
  "src/tests/fixtures/tereo-test-provisioning.json",
  buildTestProvisioningDocument()
);
