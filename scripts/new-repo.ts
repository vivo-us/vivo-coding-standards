#!/usr/bin/env node
// Creates a new repository from one of the templates in templates/.
//
//   node scripts/new-repo.ts --kind service --name foreo [--no-ui] [--out ../foreo]
//   node scripts/new-repo.ts --kind library --name foreo
//
// Every "exampleo" / "Exampleo" / "EXAMPLEO" in file contents and paths becomes the new name.
// With --no-ui, what the template's template.json lists under `noUi` is removed. Templates are
// written exactly as a production repository with a UI; nothing in their files marks the UI.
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
    // Per file: delete every line that contains one of these strings.
    deleteLines?: Record<string, string[]>;
    // Per file: delete from the first line containing `from` through the next line containing `to`.
    deleteRanges?: Record<string, { from: string; to: string }[]>;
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
    "skip-lockfile": { type: "boolean", default: false },
    "skip-format": { type: "boolean", default: false },
  },
});

const kind = values.kind ?? fail("--kind is required (service or library)");
const name = values.name ?? fail("--name is required");
const noUi = values["no-ui"];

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
const replacements: [RegExp, string][] = [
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

function deleteLines(file: string, needles: string[]) {
  const lines = fs.readFileSync(file, "utf8").split("\n");
  for (const needle of needles) {
    if (!lines.some((line) => line.includes(needle))) {
      fail(`${file}: no line contains "${needle}" (update template.json)`);
    }
  }
  const kept = lines.filter((line) => !needles.some((n) => line.includes(n)));
  fs.writeFileSync(file, kept.join("\n"));
}

function deleteRanges(file: string, ranges: { from: string; to: string }[]) {
  let lines = fs.readFileSync(file, "utf8").split("\n");
  for (const { from, to } of ranges) {
    const start = lines.findIndex((line) => line.includes(from));
    const end = lines.findIndex((line, i) => i >= start && line.includes(to));
    if (start === -1 || end === -1) {
      fail(`${file}: no range "${from}" … "${to}" (update template.json)`);
    }
    lines = [...lines.slice(0, start), ...lines.slice(end + 1)];
  }
  fs.writeFileSync(file, lines.join("\n"));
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

if (noUi) {
  const noUiSpec = manifest.noUi ?? {};
  for (const [relative, needles] of Object.entries(
    noUiSpec.deleteLines ?? {}
  )) {
    deleteLines(path.join(outDir, relative), needles);
  }
  for (const [relative, ranges] of Object.entries(
    noUiSpec.deleteRanges ?? {}
  )) {
    deleteRanges(path.join(outDir, relative), ranges);
  }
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

// Removing the UI workspace leaves the lockfile listing it, and `npm ci` refuses a lockfile
// that doesn't match package.json.
if (
  noUi &&
  !values["skip-lockfile"] &&
  fs.existsSync(path.join(outDir, "package-lock.json"))
) {
  console.log("Updating package-lock.json for the removed UI…");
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

// Renaming changes line lengths, so Markdown tables and wrapped lines need reformatting. The
// generated repo's own Prettier settings and ignore file apply.
if (!values["skip-format"]) {
  execFileSync(
    "npx",
    ["--yes", "prettier@3", "--write", ".", "--log-level", "warn"],
    {
      cwd: outDir,
      stdio: "inherit",
    }
  );
}

const leftover: string[] = [];
walk(outDir, (file) => {
  if (/exampleo/i.test(fs.readFileSync(file, "utf8")))
    leftover.push(path.relative(outDir, file));
});
if (leftover.length > 0) fail(`"${TOKEN}" is still in: ${leftover.join(", ")}`);

console.log(`Created ${path.relative(process.cwd(), outDir) || "."} from templates/${kind}${noUi ? " (no UI)" : ""}.

Next:
  cd ${path.relative(process.cwd(), outDir) || "."}
  git init -b master && git add -A && git commit -m "Initial commit from vivo-open-source-standards"
  npm ci
  Fill in README.md's opening paragraph and Current state, and NOTICE's copyright line.`);
