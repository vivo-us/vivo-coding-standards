#!/usr/bin/env node
// Fails when a production dependency's license is outside the allowlist in the
// Vivo open-source standards (section 1.3). Approved exceptions are listed by
// package name in license-exceptions.json.
import { readFileSync, realpathSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";

interface LsNode {
  name?: string;
  version?: string;
  path?: string;
  dependencies?: Record<string, LsNode>;
}

const ROOT = path.resolve(import.meta.dirname, "..");

const ALLOWED = new Set([
  "MIT",
  "ISC",
  "BSD-2-Clause",
  "BSD-3-Clause",
  "Apache-2.0",
  "0BSD",
  "BlueOak-1.0.0",
  "CC0-1.0",
  "Unlicense",
  "Python-2.0",
]);

const { packages: exceptions } = JSON.parse(
  readFileSync(path.join(ROOT, "license-exceptions.json"), "utf8")
) as { packages: string[] };

// An SPDX expression passes when one OR-alternative has only allowed licenses.
function allowed(expression: string) {
  return expression
    .replace(/[()]/g, "")
    .split(/\s+OR\s+/i)
    .some((alternative) =>
      alternative.split(/\s+AND\s+/i).every((id) => ALLOWED.has(id.trim()))
    );
}

function licenseOf(dir: string): string {
  const manifest = JSON.parse(
    readFileSync(path.join(dir, "package.json"), "utf8")
  );
  if (typeof manifest.license === "string") return manifest.license;
  if (manifest.license?.type) return manifest.license.type;
  if (Array.isArray(manifest.licenses)) {
    return manifest.licenses
      .map((l: { type?: string } | string) =>
        typeof l === "string" ? l : l.type
      )
      .join(" OR ");
  }
  return "UNKNOWN";
}

// `npm ls` exits non-zero on problems such as a missing package, which must
// fail the check too, so its status isn't swallowed.
const tree: LsNode = JSON.parse(
  execFileSync("npm", ["ls", "--omit=dev", "--all", "--long", "--json"], {
    cwd: ROOT,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  })
);

const seen = new Map<string, { name: string; license: string }>();
(function collect(node: LsNode) {
  for (const dep of Object.values(node.dependencies ?? {})) {
    // Workspace packages are this repository's own code, licensed Apache-2.0.
    // A workspace is linked into node_modules; its real path is outside it.
    const isWorkspace =
      dep.path &&
      !realpathSync(dep.path).includes(`${path.sep}node_modules${path.sep}`);
    const key = `${dep.name}@${dep.version}`;
    if (dep.path && dep.name && !isWorkspace && !seen.has(key)) {
      seen.set(key, { name: dep.name, license: licenseOf(dep.path) });
    }
    collect(dep);
  }
})(tree);

const rejected = [...seen.entries()].filter(
  ([, { name, license }]) => !exceptions.includes(name) && !allowed(license)
);

if (rejected.length > 0) {
  for (const [key, { license }] of rejected) {
    console.error(`✗ ${key}: ${license}`);
  }
  console.error(
    "\nThese licenses are outside the allowlist. Replace the dependency, or get a maintainer's approval and add it to license-exceptions.json and NOTICE."
  );
  process.exitCode = 1;
} else {
  console.log(`✓ Production dependencies with allowed licenses: ${seen.size}.`);
}
