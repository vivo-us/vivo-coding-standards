// SessionStart hook: tells Claude which version of the VIVO coding standards this repository
// follows and, when the plugin is newer, which released changes don't apply to it yet.
// Plain JavaScript, not TypeScript: it runs on whatever Node.js the developer has, and Node.js
// before 23.6 doesn't strip types.
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";

const pluginRoot =
  process.env.CLAUDE_PLUGIN_ROOT ?? path.resolve(import.meta.dirname, "..");
const projectDir = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const CHANGELOG_URL =
  "https://github.com/vivo-us/vivo-coding-standards/blob/master/CHANGELOG.md";

const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));
const parse = (version) => version.split(".").map(Number);
const compare = (a, b) => {
  const [x, y] = [parse(a), parse(b)];
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
};

const projectFile = path.join(projectDir, "vivo-standards.json");
// Not a VIVO repository, or one that predates the project file: say nothing.
if (!existsSync(projectFile)) process.exit(0);

let followed;
try {
  followed = readJson(projectFile).standardsVersion;
} catch {
  followed = undefined;
}
const plugin = readJson(
  path.join(pluginRoot, ".claude-plugin", "plugin.json")
).version;

if (!/^\d+\.\d+\.\d+$/.test(followed ?? "")) {
  console.log(
    `This repository's vivo-standards.json has no valid "standardsVersion". The VIVO coding standards plugins are version ${plugin}; ask the user which version the repository follows before applying a rule the repository doesn't already follow (standards 12.3).`
  );
  process.exit(0);
}

const order = compare(followed, plugin);
if (order === 0) process.exit(0);
if (order > 0) {
  console.log(
    `This repository follows VIVO coding standards ${followed}, but the installed plugins are ${plugin}. Tell the user to update them: /plugin marketplace update vivo, then /reload-plugins.`
  );
  process.exit(0);
}

// The changelog this plugin was released with: every version newer than the one the repository
// follows, newest first, as Nx wrote it.
const changelogFile = path.join(pluginRoot, "CHANGELOG.md");
const entries = [];
if (existsSync(changelogFile)) {
  let current;
  for (const line of readFileSync(changelogFile, "utf8").split("\n")) {
    const heading = /^##? (\d+\.\d+\.\d+)\b/.exec(line);
    if (heading) {
      current = compare(heading[1], followed) > 0 ? [line] : undefined;
      if (current) entries.push(current);
    } else if (current) {
      current.push(line);
    }
  }
}

const lines = [
  `This repository follows VIVO coding standards ${followed} (vivo-standards.json); the installed skills are version ${plugin}.`,
  `The changes released after ${followed}, listed below, don't apply to this repository yet: where a skill describes one of them, keep to what the repository does now and don't adopt the change in passing. Adopting them is an upgrade (the standards-upgrade skill), done on its own when the user asks for it.`,
];
if (entries.length > 0) {
  lines.push("", ...entries.flatMap((entry) => [entry.join("\n").trim(), ""]));
} else {
  lines.push(
    `The changelog is at ${CHANGELOG_URL}; read the entries after ${followed}.`
  );
}
console.log(lines.join("\n").trim());
