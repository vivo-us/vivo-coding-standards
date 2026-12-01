#!/usr/bin/env node
// Runs, in the current directory, the CI steps a template lists in its template.json: `npm ci`,
// then each npm script in order, stopping at the first failure.
//
//   node scripts/run-template-ci.ts <kind>
import { execFileSync } from "node:child_process";
import path from "node:path";
import fs from "node:fs";

const kind = process.argv[2];
if (!kind) {
  console.error("usage: node scripts/run-template-ci.ts <kind>");
  process.exit(1);
}

const manifestPath = path.resolve(
  import.meta.dirname,
  "..",
  "templates",
  kind,
  "template.json"
);
const { ciSteps } = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as {
  ciSteps: string[];
};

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
for (const step of ciSteps) {
  console.log(`::group::npm run ${step}`);
  run(["run", step]);
  console.log("::endgroup::");
}
