import type { ServerInstance } from "../../index.js";
import { execFileSync } from "node:child_process";
import { loadTestEnv } from "./testEnv.js";
import { fileURLToPath } from "node:url";

let server: ServerInstance | null = null;

const packageRoot = fileURLToPath(new URL("../../..", import.meta.url));

const TEREO_WAIT_MS = 120_000;

const waitFor = async (what: string, ready: () => Promise<boolean>) => {
  const deadline = Date.now() + TEREO_WAIT_MS;
  for (;;) {
    if (await ready().catch(() => false)) return;
    if (Date.now() > deadline) {
      throw new Error(
        `Timed out waiting for ${what}: is the test stack up? npm run test:stack:up`
      );
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
};

export async function setup() {
  // globalSetup runs in the main process, where the config's `env` does not apply.
  Object.assign(process.env, loadTestEnv());
  const { TEREO_URL } = process.env;

  execFileSync("npx", ["prisma", "migrate", "deploy"], {
    cwd: packageRoot,
    env: process.env,
    stdio: ["ignore", "ignore", "inherit"],
  });

  await waitFor(`Tereo at ${TEREO_URL}`, async () => {
    const res = await fetch(`${TEREO_URL}/health`);
    return res.ok;
  });
  // A token for a test client exists only once Tereo has applied the test
  // provisioning document.
  const { getClientToken } = await import("../support/principals.js");
  await waitFor("Tereo to apply the test provisioning", async () => {
    await getClientToken("writer");
    return true;
  });

  const { installOutboxLog } = await import("../support/outboxLog.js");
  await installOutboxLog();

  const { createAppServer } = await import("../../index.js");
  server = createAppServer(Number(process.env.PORT));
  await server.start();
}

export async function teardown() {
  await server?.stop();
  server = null;
}
