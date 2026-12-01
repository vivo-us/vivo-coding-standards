import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";
import { logger } from "./logger.js";
import path from "node:path";
import env from "../env.js";

// Paths the server keeps for itself; the UI, served at the root, owns the
// rest. The UI's build checks its routes against this list.
export const RESERVED_PREFIXES: readonly string[] = ["/v1", "/health", "/ws"];

// Lowercased: Express matches routes case-insensitively, so `/V1` is the API too.
export const isReservedPath = (urlPath: string): boolean => {
  const lower = urlPath.toLowerCase();
  return RESERVED_PREFIXES.some(
    (prefix) => lower === prefix || lower.startsWith(`${prefix}/`)
  );
};

// Resolved from this file, so src/ under tsx and dist/ once built land on the
// same directory: the UI package's build beside this one.
export const DEFAULT_UI_DIST_PATH = fileURLToPath(
  new URL("../../../exampleo-ui/dist", import.meta.url)
);

const resolveUiDist = (): string | null => {
  const distPath = path.resolve(env.UI_DIST_PATH ?? DEFAULT_UI_DIST_PATH);
  if (!existsSync(path.join(distPath, "index.html"))) {
    logger.info({ distPath }, "No UI build found; not serving the UI");
    return null;
  }
  logger.info({ distPath }, "Serving the UI");
  return distPath;
};

export const uiDistPath = resolveUiDist();
