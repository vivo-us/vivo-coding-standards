import path from "node:path";

/**
 * The stack docker-compose.yml in this package starts: Exampleo (its UI
 * served at /) on one port, Tereo on another, as a browser reaches them.
 */
export const e2e = {
  baseURL: `http://localhost:${process.env.E2E_EXAMPLEO_PORT ?? "4043"}`,
  tereoURL: `http://localhost:${process.env.E2E_TEREO_PORT ?? "4044"}`,

  // Tereo accepts SETUP_TOKEN (24+ characters) for its first-run setup.
  setupToken: "E2E0-SETUP-TOKEN-0000-0000-0000",
  admin: {
    name: "E2E Admin",
    email: "admin@e2e.test",
    password: "E2e-Admin-Passw0rd!",
  },
  organization: { name: "E2E Org", slug: "e2e-org", code: "E2EORG" },

  // People made by the setup project, each holding one provisioned role
  // (provisioning/e2e.json): the main flows run as the archiver.
  users: {
    archiver: {
      name: "Ada Archiver",
      email: "archiver@e2e.test",
      password: "E2e-Archiver-Passw0rd!",
      role: "exampleo_e2e_archiver",
    },
    reader: {
      name: "Rita Reader",
      email: "reader@e2e.test",
      password: "E2e-Reader-Passw0rd!",
      role: "exampleo_e2e_reader",
    },
  },

  /** Signed-in browser state per user, written by the setup project. */
  statePath: (user: string) =>
    path.join(import.meta.dirname, "..", ".auth", `${user}.json`),
} as const;

export type E2eUser = keyof typeof e2e.users;
