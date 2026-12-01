// Builds the image and starts it with its database, Redis and Tereo
// (docker-compose.yml), then checks it answers. Logs on failure; always torn down.
import { spawnSync } from "node:child_process";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "../..");
const PORT = process.env.EXAMPLEO_PORT ?? "4041";

const compose = (...args: string[]): boolean =>
  spawnSync("docker", ["compose", "-f", "docker-compose.yml", ...args], {
    cwd: ROOT,
    stdio: "inherit",
  }).status === 0;

const answers = async (urlPath: string): Promise<boolean> => {
  try {
    const res = await fetch(`http://localhost:${PORT}${urlPath}`);
    return res.ok;
  } catch {
    return false;
  }
};

let ok: boolean;
try {
  ok =
    compose(
      "up",
      "-d",
      "--build",
      "--wait",
      "--wait-timeout",
      "600",
      "exampleo",
      "exampleo-worker"
    ) &&
    (await answers("/health/ready")) &&
    (await answers("/v1/status"));
  if (!ok)
    compose("logs", "--no-color", "migrate", "exampleo", "exampleo-worker");
} finally {
  compose("down", "-v", "--remove-orphans");
}
console.log(ok ? "Smoke test passed" : "Smoke test failed");
process.exitCode = ok ? 0 : 1;
