#!/usr/bin/env node
// Keeps the templates' copies of the shared files identical to shared/.
//
//   node scripts/shared-files.ts --check   # fail if a template's copy is missing or differs
//   node scripts/shared-files.ts --write   # copy shared/ into every template
//
// Every file under shared/ belongs at the same path in every template.
import path from "node:path";
import fs from "node:fs";

const ROOT = path.resolve(import.meta.dirname, "..");
const SHARED = path.join(ROOT, "shared");
const mode = process.argv[2];
if (mode !== "--check" && mode !== "--write") {
  console.error("usage: node scripts/shared-files.ts --check | --write");
  process.exit(1);
}

function list(dir: string, prefix = ""): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const relative = path.join(prefix, entry.name);
    return entry.isDirectory()
      ? list(path.join(dir, entry.name), relative)
      : [relative];
  });
}

const files = list(SHARED);
const templates = fs
  .readdirSync(path.join(ROOT, "templates"), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => path.join(ROOT, "templates", entry.name));

let drift = 0;
for (const template of templates) {
  for (const file of files) {
    const source = fs.readFileSync(path.join(SHARED, file));
    const target = path.join(template, file);
    const label = path.relative(ROOT, target);
    if (mode === "--write") {
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, source);
      fs.chmodSync(target, fs.statSync(path.join(SHARED, file)).mode);
      continue;
    }
    if (!fs.existsSync(target)) {
      console.error(`✗ ${label} is missing`);
      drift++;
    } else if (!fs.readFileSync(target).equals(source)) {
      console.error(`✗ ${label} differs from shared/${file}`);
      drift++;
    }
  }
}

if (mode === "--write") {
  console.log(
    `Copied ${files.length} shared files into ${templates.length} templates.`
  );
} else if (drift > 0) {
  console.error(
    "\nRun `node scripts/shared-files.ts --write`, or change the file in shared/ instead."
  );
  process.exitCode = 1;
} else {
  console.log(
    `✓ ${templates.length} templates carry identical copies of ${files.length} shared files.`
  );
}
