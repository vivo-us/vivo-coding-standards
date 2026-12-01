// The end-to-end suite against packages/exampleo-e2e/docker-compose.yml's
// stack: builds and starts it, runs the specs in Chromium, and takes it down
// again (KEEP_E2E_STACK=1 keeps it). The browser comes from
// `npm run e2e:browsers`.
import { spawnSync } from "node:child_process";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "../..");
const COMPOSE_FILE = "packages/exampleo-e2e/docker-compose.yml";

const run = (command: string, args: string[]): boolean =>
  spawnSync(command, args, { cwd: ROOT, stdio: "inherit" }).status === 0;

const compose = (...args: string[]) =>
  run("docker", ["compose", "-f", COMPOSE_FILE, ...args]);

let ok = compose("up", "-d", "--build", "--wait", "--wait-timeout", "600");
if (ok) ok = run("npm", ["run", "e2e", "-w", "exampleo-e2e"]);
if (!ok) {
  compose(
    "logs",
    "--no-color",
    "--tail",
    "200",
    "exampleo",
    "exampleo-worker",
    "tereo"
  );
}
if (process.env.KEEP_E2E_STACK !== "1") {
  compose("down", "-v", "--remove-orphans");
}
process.exitCode = ok ? 0 : 1;
