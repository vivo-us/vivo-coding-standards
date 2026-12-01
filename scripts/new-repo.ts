#!/usr/bin/env node
// Creates a new repository from one of the templates in templates/.
//
//   node scripts/new-repo.ts --kind service --name foreo [--no-ui] [--private] [--out ../foreo]
//   node scripts/new-repo.ts --kind library --name foreo [--private]
//
// Every "exampleo" / "Exampleo" / "EXAMPLEO" in file contents and paths becomes the new name.
// Code that exists only with the UI (`ui`) or only in open-source repos (`oss`) is marked in the
// template, and the markers never reach a generated repo:
//   // @ui-start … // @ui-end           a block (also `#` and `<!-- -->` comments)
//   import uiRouter from "./ui/index.js"; // @ui-ignore     a single line
// When the feature is kept, only the markers go; with --no-ui or --private, the marked code goes
// too. Whole files and JSON keys removed by --no-ui are listed in template.json under `noUi`.
// --private also applies standards section 11: a proprietary LICENSE and SECURITY.md,
// "UNLICENSED" packages under the @vivo-us scope, published to GitHub Packages.
import { execFileSync } from "node:child_process";
import { parseArgs } from "node:util";
import path from "node:path";
import fs from "node:fs";

const ROOT = path.resolve(import.meta.dirname, "..");
const TOKEN = "exampleo";

// Build output and caches a template may hold after its CI ran in place.
const SKIP = new Set([
  "node_modules",
  "dist",
  "coverage",
  ".nx-cache",
  "template.json",
]);
const SKIP_PATHS = [".nx/cache", ".nx/workspace-data"];

interface TemplateManifest {
  noUi?: {
    // Files and directories to delete.
    deleteFiles?: string[];
    // Per JSON file: dotted paths to delete; a numeric segment is an array index.
    jsonDelete?: Record<string, string[]>;
  };
}

function fail(message: string): never {
  console.error(`new-repo: ${message}`);
  process.exit(1);
}

const { values } = parseArgs({
  options: {
    kind: { type: "string" },
    name: { type: "string" },
    out: { type: "string" },
    "no-ui": { type: "boolean", default: false },
    private: { type: "boolean", default: false },
    "skip-lockfile": { type: "boolean", default: false },
    "skip-format": { type: "boolean", default: false },
  },
});

const kind = values.kind ?? fail("--kind is required (service or library)");
const name = values.name ?? fail("--name is required");
const noUi = values["no-ui"];
const isPrivate = values.private;

const templateDir = path.join(ROOT, "templates", kind);
if (!fs.existsSync(templateDir)) {
  const kinds = fs.readdirSync(path.join(ROOT, "templates")).join(", ");
  fail(`unknown --kind "${kind}"; choose one of: ${kinds}`);
}
if (!/^[a-z][a-z0-9-]*$/.test(name)) {
  fail(
    "--name must be lowercase letters, digits and hyphens, starting with a letter"
  );
}
if (name.includes(TOKEN)) fail(`--name may not contain "${TOKEN}"`);
if (noUi && kind !== "service") fail("--no-ui applies only to --kind service");

const outDir = path.resolve(values.out ?? name);
if (fs.existsSync(outDir) && fs.readdirSync(outDir).length > 0) {
  fail(`${outDir} exists and is not empty`);
}

const pascal = name
  .split("-")
  .map((part) => part[0].toUpperCase() + part.slice(1))
  .join("");
// GitHub Packages only serves npm packages under the organization's scope, so a private
// repository's `@exampleo-io/sdk` becomes `@vivo-us/exampleo-sdk` before the name is replaced.
const replacements: [RegExp, string][] = [
  ...(isPrivate
    ? ([
        [/@exampleo-io\//g, "@vivo-us/exampleo-"],
        [/@exampleo-io\b/g, "@vivo-us"],
      ] as [RegExp, string][])
    : []),
  [/EXAMPLEO/g, name.toUpperCase().replaceAll("-", "_")],
  [/Exampleo/g, pascal],
  [/exampleo/g, name],
];
const rename = (text: string) =>
  replacements.reduce(
    (acc, [pattern, value]) => acc.replace(pattern, value),
    text
  );

function isBinary(buffer: Buffer) {
  return buffer.subarray(0, 8000).includes(0);
}

function copy(from: string, to: string) {
  const relative = path.relative(templateDir, from);
  if (SKIP_PATHS.some((p) => relative === p || relative.startsWith(`${p}/`)))
    return;
  const stat = fs.lstatSync(from);
  if (stat.isDirectory()) {
    fs.mkdirSync(to, { recursive: true });
    for (const entry of fs.readdirSync(from)) {
      if (SKIP.has(entry) || entry.endsWith(".tsbuildinfo")) continue;
      copy(path.join(from, entry), path.join(to, rename(entry)));
    }
    return;
  }
  const buffer = fs.readFileSync(from);
  if (isBinary(buffer)) fs.writeFileSync(to, buffer);
  else fs.writeFileSync(to, rename(buffer.toString("utf8")));
  fs.chmodSync(to, stat.mode);
}

const BLOCK_MARKER = /^\s*(?:\/\/|#|<!--)\s*@(ui|oss)-(start|end)\b.*$/;
const LINE_MARKER = /\s*(?:\/\/|#|<!--)\s*@(ui|oss)-ignore\b(?:\s*-->)?\s*$/;

function stripMarkers(file: string, keep: Record<string, boolean>) {
  const text = fs.readFileSync(file, "utf8");
  if (!/@(ui|oss)-/.test(text)) return;
  const out: string[] = [];
  const open: string[] = [];
  for (const line of text.split("\n")) {
    const block = BLOCK_MARKER.exec(line);
    if (block?.[2] === "start") {
      open.push(block[1]);
      continue;
    }
    if (block?.[2] === "end") {
      if (open.pop() !== block[1]) fail(`${file}: unmatched @${block[1]}-end`);
      continue;
    }
    if (open.some((feature) => !keep[feature])) continue;
    const lineMarker = LINE_MARKER.exec(line);
    if (lineMarker) {
      if (keep[lineMarker[1]]) out.push(line.replace(LINE_MARKER, ""));
      continue;
    }
    out.push(line);
  }
  if (open.length > 0) fail(`${file}: @${open.at(-1)}-start without an end`);
  fs.writeFileSync(file, out.join("\n"));
}

// Standards section 11: what a closed-source repository has instead of the open-source files.
const APACHE_PHRASES: [string, string][] = [
  [
    "Licensed under the Apache License, Version 2.0 (see LICENSE).",
    "Proprietary and confidential. See LICENSE.",
  ],
  [
    "Apache-2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).",
    "Proprietary. See [LICENSE](LICENSE) and [NOTICE](NOTICE).",
  ],
];

function makePrivate(file: string) {
  const relative = path.relative(outDir, file);
  // The root LICENSE and any package's own copy.
  if (path.basename(relative) === "LICENSE") {
    fs.copyFileSync(path.join(ROOT, "scripts", "private", "LICENSE"), file);
    return;
  }
  if (relative === "SECURITY.md") {
    const text = fs.readFileSync(
      path.join(ROOT, "scripts", "private", "SECURITY.md"),
      "utf8"
    );
    fs.writeFileSync(file, rename(text));
    return;
  }
  let text = fs.readFileSync(file, "utf8");
  for (const [from, to] of APACHE_PHRASES) text = text.replaceAll(from, to);
  if (path.basename(file) === "package.json") {
    const manifest = JSON.parse(text);
    manifest.license = "UNLICENSED";
    if (manifest.publishConfig) {
      manifest.publishConfig = { registry: "https://npm.pkg.github.com" };
    }
    text = `${JSON.stringify(manifest, null, 2)}\n`;
  }
  fs.writeFileSync(file, text);
}

function walk(dir: string, visit: (file: string) => void) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, visit);
    else if (!isBinary(fs.readFileSync(full))) visit(full);
  }
}

// Dotted paths into a JSON file; a numeric segment is an array index.
function deleteJsonPaths(file: string, paths: string[]) {
  const data = JSON.parse(fs.readFileSync(file, "utf8"));
  // Highest indices first, so deleting one doesn't shift the next.
  const sorted = [...paths].sort((a, b) =>
    b.localeCompare(a, undefined, { numeric: true })
  );
  for (const dotted of sorted) {
    const keys = dotted.split(".");
    const last = keys.pop()!;
    const parent = keys.reduce((node, key) => node?.[key], data);
    if (parent === undefined) fail(`${file}: no ${dotted}`);
    if (Array.isArray(parent)) parent.splice(Number(last), 1);
    else delete parent[last];
  }
  fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
}

copy(templateDir, outDir);

const manifestPath = path.join(templateDir, "template.json");
const manifest: TemplateManifest = fs.existsSync(manifestPath)
  ? JSON.parse(rename(fs.readFileSync(manifestPath, "utf8")))
  : {};

walk(outDir, (file) => stripMarkers(file, { ui: !noUi, oss: !isPrivate }));
if (isPrivate) {
  walk(outDir, (file) => {
    if (!file.includes(`${path.sep}node_modules${path.sep}`)) makePrivate(file);
  });
  const npmrc = path.join(outDir, ".npmrc");
  const existing = fs.existsSync(npmrc) ? fs.readFileSync(npmrc, "utf8") : "";
  fs.writeFileSync(
    npmrc,
    `${existing}@vivo-us:registry=https://npm.pkg.github.com\n`
  );
}
if (noUi) {
  const noUiSpec = manifest.noUi ?? {};
  for (const relative of noUiSpec.deleteFiles ?? []) {
    const target = path.join(outDir, relative);
    if (!fs.existsSync(target))
      fail(`${relative} does not exist (update template.json)`);
    fs.rmSync(target, { recursive: true });
  }
  for (const [relative, paths] of Object.entries(noUiSpec.jsonDelete ?? {})) {
    deleteJsonPaths(path.join(outDir, relative), paths);
  }
}

// Removing the UI workspace or renaming packages leaves the lockfile out of date, and `npm ci`
// refuses a lockfile that doesn't match package.json.
if (
  (noUi || isPrivate) &&
  !values["skip-lockfile"] &&
  fs.existsSync(path.join(outDir, "package-lock.json"))
) {
  console.log("Updating package-lock.json…");
  execFileSync(
    "npm",
    [
      "install",
      "--package-lock-only",
      "--ignore-scripts",
      "--no-audit",
      "--no-fund",
    ],
    {
      cwd: outDir,
      stdio: "inherit",
    }
  );
}

// Renaming and removing markers change line lengths, so imports (sorted by length) and Markdown
// tables need sorting and formatting again, with the generated repo's own script and settings.
// Prettier may then wrap a lengthened import onto several lines, which moves it in the sort order,
// so imports are sorted once more after it.
if (!values["skip-format"]) {
  const sortImports = () => {
    if (fs.existsSync(path.join(outDir, "scripts", "sort-imports.ts"))) {
      execFileSync(process.execPath, ["scripts/sort-imports.ts"], {
        cwd: outDir,
        stdio: ["ignore", "ignore", "inherit"],
      });
    }
  };
  const prettier = () =>
    execFileSync(
      "npx",
      ["--yes", "prettier@3", "--write", ".", "--log-level", "warn"],
      {
        cwd: outDir,
        stdio: "inherit",
      }
    );
  sortImports();
  prettier();
  sortImports();
  prettier();
}

const leftover: string[] = [];
walk(outDir, (file) => {
  if (/exampleo/i.test(fs.readFileSync(file, "utf8")))
    leftover.push(path.relative(outDir, file));
});
if (leftover.length > 0) fail(`"${TOKEN}" is still in: ${leftover.join(", ")}`);

if (isPrivate) {
  const open: string[] = [];
  walk(outDir, (file) => {
    const text = fs.readFileSync(file, "utf8");
    const relative = path.relative(outDir, file);
    if (
      APACHE_PHRASES.some(([from]) => text.includes(from)) ||
      (path.basename(file) === "package.json" &&
        /"license": "Apache-2.0"/.test(text)) ||
      text.includes(`@${name}-io/`)
    ) {
      open.push(relative);
    }
  });
  if (open.length > 0)
    fail(`open-source terms are still in: ${open.join(", ")}`);
}

const variant = [noUi && "no UI", isPrivate && "closed source"].filter(Boolean);
console.log(`Created ${path.relative(process.cwd(), outDir) || "."} from templates/${kind}${variant.length ? ` (${variant.join(", ")})` : ""}.

Next:
  cd ${path.relative(process.cwd(), outDir) || "."}
  git init -b master && git add -A && git commit -m "Initial commit from vivo-coding-standards"
  npm ci
  Fill in README.md's opening paragraph and Current state.${isPrivate ? "\n  Make the GitHub repository private before the first push." : ""}`);
