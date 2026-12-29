#!/usr/bin/env node
// Runs, in the current directory, the CI steps a template lists in its template.json: `npm ci`,
// then each npm script in order, stopping at the first failure. With --no-ui (a repository
// generated with --no-ui), the steps in `noUiSkipSteps` are left out, and with --type1 (one
// generated with --type 1) those in `type1SkipSteps`.
//
//   node scripts/run-template-ci.ts <kind> [--no-ui] [--type1]
import { execFileSync } from "node:child_process";
import { parseArgs } from "node:util";
import path from "node:path";
import fs from "node:fs";

interface TemplateManifest {
  ciSteps: string[];
  noUiSkipSteps?: string[];
  type1SkipSteps?: string[];
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    "no-ui": { type: "boolean", default: false },
    type1: { type: "boolean", default: false },
  },
});
const kind = positionals[0];
if (!kind) {
  console.error(
    "usage: node scripts/run-template-ci.ts <kind> [--no-ui] [--type1]"
  );
  process.exit(1);
}

const manifestPath = path.resolve(
  import.meta.dirname,
  "..",
  "templates",
  kind,
  "template.json"
);
const manifest = JSON.parse(
  fs.readFileSync(manifestPath, "utf8")
) as TemplateManifest;
const skip = new Set([
  ...(values["no-ui"] ? (manifest.noUiSkipSteps ?? []) : []),
  ...(values.type1 ? (manifest.type1SkipSteps ?? []) : []),
]);
const steps = manifest.ciSteps.filter((step) => !skip.has(step));

function run(args: string[]) {
  try {
    execFileSync("npm", args, { stdio: "inherit" });
  } catch {
    console.error(`::error::npm ${args.join(" ")} failed`);
    process.exit(1);
  }
}

console.log("::group::npm ci");
run(["ci", "--no-audit", "--no-fund"]);
console.log("::endgroup::");
for (const step of steps) {
  console.log(`::group::npm run ${step}`);
  run(["run", step]);
  console.log("::endgroup::");
}
