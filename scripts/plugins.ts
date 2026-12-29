#!/usr/bin/env node
// Keeps the Claude Code plugins in plugins/ in step with the standards (standards 9.2):
//
// - every plugin's `version` is the root package.json's;
// - every plugin carries a copy of CHANGELOG.md, which the vivo-standards SessionStart hook and the
//   auditor agents read to tell what doesn't apply to a repository yet;
// - every plugin carries, in `standards/`, the sections its skills and auditor agent cover. Links
//   to files outside a plugin's copy point at the standards repository on GitHub.
//
//   node scripts/plugins.ts --check   # CI: fail when anything is out of step
//   node scripts/plugins.ts --write   # after changing a standard, and after a version bump
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const REPO = "https://github.com/vivo-us/vivo-coding-standards";

// The sections each plugin carries, by file name in standards/.
const SECTIONS: Record<string, string[]> = {
  "vivo-standards": [
    "01-licensing.md",
    "02-repository.md",
    "03-naming-and-packages.md",
    "04-tooling.md",
    "code-style.md",
    "07-releases.md",
    "08-ci.md",
    "09-claude-tooling.md",
    "10-security.md",
    "11-closed-source.md",
  ],
  "vivo-service": ["05-backend.md", "12-application-types.md"],
  "vivo-ui": ["06-frontend.md"],
};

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
// Before the first release there is no tag to link to.
const ref = version === "0.0.0" ? "master" : `v${version}`;
const stale: string[] = [];

/** Writes `text` to `file` when it differs, recording the file as stale. */
function sync(file: string, text: string): void {
  if (existsSync(file) && readFileSync(file, "utf8") === text) return;
  stale.push(path.relative(ROOT, file));
  if (mode === "--write") {
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, text);
  }
}

/** Points relative links that leave the plugin's copy of the standards at GitHub. */
function relink(text: string, bundled: string[]): string {
  return text.replace(/\]\(([^)\s]+)\)/g, (match, target: string) => {
    if (/^[a-z]+:|^#/.test(target)) return match;
    const [file, anchor] = target.split("#");
    const resolved = path.posix.normalize(path.posix.join("standards", file));
    if (
      resolved.startsWith("standards/") &&
      bundled.includes(resolved.slice(10))
    )
      return match;
    const kind =
      resolved.endsWith(".md") || path.posix.extname(resolved)
        ? "blob"
        : "tree";
    return `](${REPO}/${kind}/${ref}/${resolved}${anchor === undefined ? "" : `#${anchor}`})`;
  });
}

const changelogPath = path.join(ROOT, "CHANGELOG.md");
const changelog = existsSync(changelogPath)
  ? readFileSync(changelogPath, "utf8")
  : undefined;

for (const plugin of readdirSync(path.join(ROOT, "plugins"))) {
  const dir = path.join(ROOT, "plugins", plugin);
  const file = path.join(dir, ".claude-plugin", "plugin.json");
  const manifest = JSON.parse(readFileSync(file, "utf8")) as {
    version?: string;
  };
  manifest.version = version;
  sync(file, `${JSON.stringify(manifest, null, 2)}\n`);

  if (changelog !== undefined) sync(path.join(dir, "CHANGELOG.md"), changelog);

  const bundled = SECTIONS[plugin];
  if (bundled === undefined) {
    console.error(
      `No sections listed for plugin ${plugin} in scripts/plugins.ts.`
    );
    process.exit(1);
  }
  const target = path.join(dir, "standards");
  for (const name of bundled) {
    const source = readFileSync(path.join(ROOT, "standards", name), "utf8");
    sync(path.join(target, name), relink(source, bundled));
  }
  if (existsSync(target)) {
    for (const extra of readdirSync(target).filter(
      (n) => !bundled.includes(n)
    )) {
      stale.push(path.relative(ROOT, path.join(target, extra)));
      if (mode === "--write") rmSync(path.join(target, extra));
    }
  }
}

if (stale.length === 0) {
  console.log(
    `✓ The plugins are at version ${version} and carry the current standards.`
  );
} else if (mode === "--write") {
  console.log(`Updated to ${version}: ${stale.join(", ")}`);
} else {
  console.error(
    `Out of step with version ${version} or standards/: ${stale.join(", ")}. Run npm run plugins:write.`
  );
  process.exit(1);
}
