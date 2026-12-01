#!/usr/bin/env node
// Checks each released package the way a consumer receives it. Run after
// `npm run build`.
//
// - Contents: every `exports` target, README, LICENSE and NOTICE are in the
//   tarball; tests, TypeScript sources and build caches are not.
// - Exports: every `exports` entry has `types` and `default`, each built from a
//   file in `src/`, and `main` / `types` match the "." entry.
// - Dependencies: every runtime `dependency` and `peerDependency` is imported
//   by the built output, and everything the output imports is declared.
//   (Vivo open-source standards, section 4.6.)
import { execFileSync } from "node:child_process";
import { builtinModules } from "node:module";
import path from "node:path";
import fs from "node:fs";

const ROOT = path.resolve(import.meta.dirname, "..");
const readJson = (file) => JSON.parse(fs.readFileSync(file, "utf8"));

const REQUIRED = ["package.json", "README.md", "LICENSE", "NOTICE"];
const FORBIDDEN = [
  [/(^|\/)tests?\//, "a test file"],
  [/\.test(-d)?\.[cm]?[jt]s$/, "a test file"],
  [/(?<!\.d)\.ts$/, "TypeScript source"],
  [/\.tsbuildinfo$/, "a build cache"],
];
const BUILTINS = new Set(builtinModules);

let failed = false;
const fail = (msg) => {
  console.error(`✗ ${msg}`);
  failed = true;
};

function packageName(specifier) {
  const parts = specifier.split("/");
  return specifier.startsWith("@") ? parts.slice(0, 2).join("/") : parts[0];
}

function importsOf(dir) {
  const found = new Set();
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      for (const name of importsOf(full)) found.add(name);
    } else if (entry.name.endsWith(".js")) {
      const code = fs.readFileSync(full, "utf8");
      const pattern =
        /(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)["']([^"'./][^"']*)["']/g;
      for (const [, specifier] of code.matchAll(pattern)) {
        if (specifier.startsWith("node:") || BUILTINS.has(specifier)) continue;
        found.add(packageName(specifier));
      }
    }
  }
  return found;
}

function checkExports(name, dir, manifest) {
  const entries =
    typeof manifest.exports === "string"
      ? { ".": { default: manifest.exports } }
      : (manifest.exports ?? {});
  if (!entries["."]) fail(`${name}: \`exports\` has no "." entry`);
  for (const [subpath, target] of Object.entries(entries)) {
    if (typeof target !== "object" || !target.types || !target.default) {
      fail(`${name}: exports["${subpath}"] needs both "types" and "default"`);
      continue;
    }
    const built = target.default.replace(/^\.\/dist\//, "");
    const source = path.join(dir, "src", built.replace(/\.js$/, ".ts"));
    if (!fs.existsSync(source)) {
      fail(
        `${name}: exports["${subpath}"] points at ${target.default}, built from no file in src/`
      );
    }
    if (target.types !== target.default.replace(/\.js$/, ".d.ts")) {
      fail(`${name}: exports["${subpath}"].types doesn't match its default`);
    }
  }
  const root = entries["."];
  if (root && manifest.main !== root.default) {
    fail(`${name}: "main" should be ${root.default}`);
  }
  if (root && manifest.types !== root.types) {
    fail(`${name}: "types" should be ${root.types}`);
  }
}

function checkDependencies(name, dir, manifest) {
  const declared = new Set([
    ...Object.keys(manifest.dependencies ?? {}),
    ...Object.keys(manifest.peerDependencies ?? {}),
  ]);
  const imported = importsOf(path.join(dir, "dist"));
  for (const dep of declared) {
    if (!imported.has(dep)) {
      fail(
        `${name}: declares ${dep} but its built output never imports it (a types-only need belongs in devDependencies)`
      );
    }
  }
  for (const dep of imported) {
    if (dep !== name && !declared.has(dep)) {
      fail(`${name}: imports ${dep} without declaring it`);
    }
  }
}

const versions = execFileSync(
  process.execPath,
  ["scripts/release-versions.mjs"],
  { cwd: ROOT, encoding: "utf8" }
);

for (const line of versions.trim().split("\n")) {
  const [name] = line.split(" ");
  const before = failed;
  failed = false;
  const dir = fs.realpathSync(path.join(ROOT, "node_modules", name));
  const manifest = readJson(path.join(dir, "package.json"));
  const [result] = JSON.parse(
    execFileSync("npm", ["pack", "--dry-run", "--json", "-w", name], {
      cwd: ROOT,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    })
  );
  const files = new Set(result.files.map((f) => f.path));

  const exportTargets = Object.values(manifest.exports ?? {}).flatMap((t) =>
    typeof t === "string" ? [t] : Object.values(t)
  );
  for (const file of [...REQUIRED, ...exportTargets]) {
    const relative = file.replace(/^\.\//, "");
    if (!files.has(relative))
      fail(`${name}: ${relative} is not in the package`);
  }
  for (const file of files) {
    for (const [pattern, what] of FORBIDDEN) {
      if (pattern.test(file)) fail(`${name}: ${file} is ${what}`);
    }
  }
  checkExports(name, dir, manifest);
  checkDependencies(name, dir, manifest);

  if (!failed) console.log(`✓ ${name}: ${files.size} files`);
  failed = failed || before;
}

if (failed) process.exitCode = 1;
