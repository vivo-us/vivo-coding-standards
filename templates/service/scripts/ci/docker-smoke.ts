// Builds both images and starts them with their database, Redis and Tereo
// (docker-compose.yml): the migrate image applies the migrations, then the app
// image's API and worker must answer. Also checks that the Prisma CLI is in the
// migrate image and not in the app image. Logs on failure; always torn down.
import { spawnSync } from "node:child_process";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "../..");
const PORT = process.env.EXAMPLEO_PORT ?? "4041";
// The tags docker-compose.yml gives the two builds.
const APP_IMAGE = "exampleo:local";
const MIGRATE_IMAGE = "exampleo-migrate:local";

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

// Both images install their packages under /app.
const hasPrismaCli = (image: string): boolean =>
  spawnSync(
    "docker",
    [
      "run",
      "--rm",
      "--entrypoint",
      "test",
      image,
      "-e",
      "/app/node_modules/prisma/package.json",
    ],
    { stdio: "ignore" }
  ).status === 0;

const check = (ok: boolean, failure: string): boolean => {
  if (!ok) console.error(failure);
  return ok;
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
    check(await answers("/health/ready"), "/health/ready did not answer") &&
    check(await answers("/v1/status"), "/v1/status did not answer") &&
    check(hasPrismaCli(MIGRATE_IMAGE), "The migrate image has no Prisma CLI") &&
    check(!hasPrismaCli(APP_IMAGE), "The app image carries the Prisma CLI");
  if (!ok)
    compose("logs", "--no-color", "migrate", "exampleo", "exampleo-worker");
} finally {
  compose("down", "-v", "--remove-orphans");
}
console.log(ok ? "Smoke test passed" : "Smoke test failed");
process.exitCode = ok ? 0 : 1;
