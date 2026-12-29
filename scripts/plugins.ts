#!/usr/bin/env node
// Keeps the Claude Code plugins in plugins/ in step with the standards version (standards 9.2):
// every plugin's `version` is the root package.json's, and vivo-standards carries a copy of
// CHANGELOG.md, which its SessionStart hook reads to tell Claude what doesn't apply to a
// repository yet.
//
//   node scripts/plugins.ts --check   # CI: fail when anything is out of step
//   node scripts/plugins.ts --write   # after a version bump
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const mode = process.argv[2];
if (mode !== "--check" && mode !== "--write") {
  console.error("usage: node scripts/plugins.ts --check | --write");
  process.exit(1);
}

const version = (
  JSON.parse(readFileSync(path.join(ROOT, "package.json"), "utf8")) as {
    version: string;
  }
).version;
const stale: string[] = [];

for (const plugin of readdirSync(path.join(ROOT, "plugins"))) {
  const file = path.join(
    ROOT,
    "plugins",
    plugin,
    ".claude-plugin",
    "plugin.json"
  );
  const manifest = JSON.parse(readFileSync(file, "utf8")) as {
    version?: string;
  };
  if (manifest.version === version) continue;
  stale.push(path.relative(ROOT, file));
  manifest.version = version;
  if (mode === "--write")
    writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`);
}

const changelog = path.join(ROOT, "CHANGELOG.md");
const copy = path.join(ROOT, "plugins", "vivo-standards", "CHANGELOG.md");
if (existsSync(changelog)) {
  const text = readFileSync(changelog, "utf8");
  if (!existsSync(copy) || readFileSync(copy, "utf8") !== text) {
    stale.push(path.relative(ROOT, copy));
    if (mode === "--write") writeFileSync(copy, text);
  }
}

if (stale.length === 0) {
  console.log(`✓ The plugins are at version ${version}.`);
} else if (mode === "--write") {
  console.log(`Updated to ${version}: ${stale.join(", ")}`);
} else {
  console.error(
    `Out of step with version ${version}: ${stale.join(", ")}. Run node scripts/plugins.ts --write.`
  );
  process.exit(1);
}
