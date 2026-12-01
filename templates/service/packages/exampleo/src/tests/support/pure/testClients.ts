import type { Permission } from "../../../definitions/tereoDeclaration.js";
import type { ProvisioningDocument } from "@tereo-io/sdk";

// Type-only imports: `npm run tereo:provisioning` runs this file with node,
// which cannot resolve the source tree's `.js` specifiers.
const SERVICE_SLUG = "exampleo";

// Tereo's built-in organization; provisioning documents cannot create one.
export const TEST_ORGANIZATION_ID = "a22161a6-8700-56d4-855c-093b3a7e71c2";

export interface TestClient {
  clientId: string;
  /** The variable in Tereo's environment, and in tereo-test.env, that holds the secret. */
  secretFrom: string;
  permissions: Permission[];
}

export const TEST_CLIENTS = {
  reader: {
    clientId: "exampleo-test-reader",
    secretFrom: "EXAMPLEO_TEST_READER_SECRET",
    permissions: ["exampleo.projects.read"],
  },
  writer: {
    clientId: "exampleo-test-writer",
    secretFrom: "EXAMPLEO_TEST_WRITER_SECRET",
    permissions: ["exampleo.projects.write"],
  },
  archiver: {
    clientId: "exampleo-test-archiver",
    secretFrom: "EXAMPLEO_TEST_ARCHIVER_SECRET",
    permissions: ["exampleo.projects.archive"],
  },
  none: {
    clientId: "exampleo-test-none",
    secretFrom: "EXAMPLEO_TEST_NONE_SECRET",
    permissions: [],
  },
} as const satisfies Record<string, TestClient>;

export type TestClientName = keyof typeof TEST_CLIENTS;

const roleName = (name: string) => `exampleo_test_${name}`;

// Org-bound integrations sign in with client_credentials and act as their
// service-account user, holding only the roles listed here.
export const buildTestProvisioningDocument = (): ProvisioningDocument => {
  const clients = Object.entries(TEST_CLIENTS);
  return {
    version: "0.0.0",
    roles: clients
      .filter(([, client]) => client.permissions.length > 0)
      .map(([name, client]) => ({
        name: roleName(name),
        displayName: `Exampleo test ${name}`,
        orgAssignable: true,
        permissions: [...client.permissions],
      })),
    integrations: clients.map(([name, client]) => ({
      slug: client.clientId,
      name: `Exampleo test ${name}`,
      organizationId: TEST_ORGANIZATION_ID,
      secretFrom: client.secretFrom,
      roles: client.permissions.length > 0 ? [roleName(name)] : [],
      audiences: [SERVICE_SLUG],
    })),
  };
};
