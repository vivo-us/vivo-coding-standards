// Lints the chart with every example values file; the chart's own checks fail
// rendering on a configuration the service would refuse.
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import path from "node:path";

const CHART = path.resolve(import.meta.dirname, "../../charts/exampleo");

let failed = false;
for (const file of readdirSync(path.join(CHART, "ci")).sort()) {
  if (!file.endsWith(".yaml")) continue;
  const { status } = spawnSync(
    "helm",
    ["lint", "--strict", CHART, "-f", path.join(CHART, "ci", file)],
    { stdio: "inherit" }
  );
  if (status !== 0) failed = true;
}
process.exitCode = failed ? 1 : 0;
