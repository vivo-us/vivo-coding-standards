#!/usr/bin/env node
// Checks what `npm pack` would ship for each released package: every `exports`
// target is in the tarball, the license files are, and tests and TypeScript
// sources are not. Run after `npm run build`.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));

const REQUIRED = ["package.json", "README.md", "LICENSE", "NOTICE"];
const FORBIDDEN = [
  [/(^|\/)tests?\//, "a test file"],
  [/\.test\.[cm]?[jt]s$/, "a test file"],
  [/(?<!\.d)\.ts$/, "TypeScript source"],
  [/\.tsbuildinfo$/, "a build cache"],
];

function targets(exportsField) {
  if (typeof exportsField === "string") return [exportsField];
  return Object.values(exportsField ?? {}).flatMap(targets);
}

let failed = false;
const fail = (msg) => {
  console.error(`✗ ${msg}`);
  failed = true;
};

const versions = execFileSync("node", ["scripts/release-versions.mjs"], {
  cwd: ROOT,
  encoding: "utf8",
});

for (const line of versions.trim().split("\n")) {
  const [name] = line.split(" ");
  const [result] = JSON.parse(
    execFileSync("npm", ["pack", "--dry-run", "--json", "-w", name], {
      cwd: ROOT,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    })
  );
  const files = new Set(result.files.map((f) => f.path));
  const dir = result.filename && resolve(ROOT, "node_modules", name);
  const manifest = readJson(resolve(dir, "package.json"));

  for (const path of [...REQUIRED, ...targets(manifest.exports)]) {
    const file = path.replace(/^\.\//, "");
    if (!files.has(file)) fail(`${name}: ${file} is not in the package`);
  }
  for (const file of files) {
    for (const [pattern, what] of FORBIDDEN) {
      if (pattern.test(file)) fail(`${name}: ${file} is ${what}`);
    }
  }
  if (!failed) console.log(`✓ ${name}: ${files.size} files`);
}

if (failed) process.exitCode = 1;
