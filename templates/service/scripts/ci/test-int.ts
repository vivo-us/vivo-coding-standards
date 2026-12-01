// The integration suite against docker-compose.test.yml's stack: brings it up,
// runs the int project, and takes it down again (KEEP_TEST_STACK=1 keeps it).
import { spawnSync } from "node:child_process";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "../..");

const run = (command: string, args: string[]): boolean =>
  spawnSync(command, args, { cwd: ROOT, stdio: "inherit" }).status === 0;

const compose = (...args: string[]) =>
  run("docker", ["compose", "-f", "docker-compose.test.yml", ...args]);

let ok = compose("up", "-d", "--wait", "--wait-timeout", "300");
if (ok) ok = run("npx", ["nx", "run", "exampleo:test:int", "--skip-nx-cache"]);
if (!ok) compose("logs", "--no-color", "--tail", "200", "tereo");
if (process.env.KEEP_TEST_STACK !== "1") {
  compose("down", "-v", "--remove-orphans");
}
process.exitCode = ok ? 0 : 1;
