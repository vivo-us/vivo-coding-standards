import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";
import { logger } from "./logger.js";
import path from "node:path";
import env from "../env.js";

// Paths the server keeps for itself; the UI, served at the root, owns the
// rest. The UI's build checks its routes against this list. A missing file
// under /assets is a 404, not the app shell.
export const RESERVED_PREFIXES: readonly string[] = [
  "/v1",
  "/health",
  "/ws",
  "/assets",
  "/ui-config.json",
];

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

/** What the UI needs to sign in, public by design; null without a login client. */
export const uiConfig = (): { tereoUrl: string; clientId: string } | null =>
  env.UI_CLIENT_ID
    ? {
        tereoUrl: (env.UI_TEREO_URL ?? env.TEREO_URL).replace(/\/+$/, ""),
        clientId: env.UI_CLIENT_ID,
      }
    : null;

/**
 * The UI's content security policy: its own scripts and fonts, inline styles
 * (component libraries set them), and calls to Tereo and its socket, where
 * the page exchanges its code, renews its token and hears of permission
 * changes. Insecure requests are upgraded only when Tereo is on https, so a
 * local http stack keeps working.
 */
export const uiCspDirectives = (): Record<string, string[]> => {
  const tereo = new URL(env.UI_TEREO_URL ?? env.TEREO_URL);
  const socket = `${tereo.protocol === "https:" ? "wss:" : "ws:"}//${tereo.host}`;
  return {
    "default-src": ["'self'"],
    "script-src": ["'self'"],
    "connect-src": ["'self'", tereo.origin, socket],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:"],
    "font-src": ["'self'", "data:"],
    "object-src": ["'none'"],
    "frame-ancestors": ["'none'"],
    "form-action": ["'self'"],
    "base-uri": ["'self'"],
    ...(tereo.protocol === "https:" ? { "upgrade-insecure-requests": [] } : {}),
  };
};
