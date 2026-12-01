import "./preload.js";
import { z } from "zod";

const int = (min: number, max: number, fallback: number) =>
  z.coerce.number().int().min(min).max(max).default(fallback);

// `id:base64key,id:base64key`, each key 32 bytes: ENCRYPTION_KEYS, every key
// that may still open a sealed value, and CURSOR_KEYS, every key that may
// still verify a list cursor.
const keyRing = z.string().transform((val, ctx) => {
  const keys = new Map<string, Buffer>();
  for (const entry of val
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)) {
    const [id, key] = entry.split(":");
    const bytes = Buffer.from(key ?? "", "base64");
    if (!id || !/^[a-z0-9-]{1,32}$/i.test(id) || bytes.length !== 32) {
      ctx.addIssue({
        code: "custom",
        message: "each entry must be <id>:<32 bytes, base64>",
      });
      return z.NEVER;
    }
    keys.set(id, bytes);
  }
  return keys;
});

const list = z.string().transform((val) =>
  val
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
);

export const EnvSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "production", "test"])
      .default("development"),
    LOG_LEVEL: z
      .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
      .default("info"),
    ROLE: z.enum(["all", "api", "worker"]).default("all"),
    PORT: int(1, 65535, 4041),
    WORKER_HEALTH_PORT: int(1, 65535, 4042),
    DATABASE_URL: z.string().min(1),
    DB_POOL_MAX: int(1, 1000, 10),
    // The default for every statement; jobs that need longer raise it for
    // their own transaction.
    DB_STATEMENT_TIMEOUT_MS: int(100, 3_600_000, 30_000),
    DB_LONG_STATEMENT_TIMEOUT_MS: int(1000, 86_400_000, 600_000),
    REDIS_URL: z.string().min(1),
    TEREO_URL: z.url(),
    TEREO_CLIENT_ID: z.string().min(1).default("exampleo"),
    TEREO_CLIENT_SECRET: z.string().min(1),
    REQUEST_HANDLER_KEY: z.string().min(32),
    ENCRYPTION_KEYS: keyRing,
    // Seals new values; the others in ENCRYPTION_KEYS only open old ones.
    ENCRYPTION_KEY_ID: z.string().min(1),
    CURSOR_KEYS: keyRing,
    // Signs new list cursors; the others in CURSOR_KEYS only verify old ones.
    CURSOR_KEY_ID: z.string().min(1),
    // Browser origins allowed to call the API; empty allows none.
    CORS_ORIGINS: list.default([]),
    // Express `trust proxy`: a hop count, a CIDR list, or "false".
    TRUST_PROXY: z.string().default("false"),
    // On SIGTERM, how long draining may take before the process exits anyway.
    // Keep it below the pod's terminationGracePeriodSeconds.
    SHUTDOWN_TIMEOUT_SECONDS: int(1, 600, 25),
    // Requests per second per caller, and per IP before authentication.
    RATE_LIMIT_PER_SECOND: int(1, 100_000, 50),
    RATE_LIMIT_PRE_AUTH_PER_SECOND: int(1, 100_000, 100),
    IDEMPOTENCY_KEY_TTL_HOURS: int(1, 720, 24),
    // How long a token Tereo accepted is trusted before asking again; a
    // revoked token keeps working for up to this long.
    TEREO_INTROSPECTION_CACHE_SECONDS: int(0, 300, 60),
    SOCKET_MAX_PER_USER: int(1, 10_000, 10),
    SOCKET_MAX_PER_POD: int(1, 1_000_000, 10_000),
    // How often each pod asks Tereo again about its sockets' tokens.
    SOCKET_RECHECK_INTERVAL_MS: int(1000, 3_600_000, 60_000),
    REALTIME_POLL_INTERVAL_MS: int(50, 60_000, 250),
    IDEMPOTENCY_CLEANUP_INTERVAL_MS: int(1000, 86_400_000, 600_000),
    // Retention: unsent realtime hints, dead-lettered Tereo outbox rows, and
    // project activity (whole monthly partitions are dropped).
    REALTIME_OUTBOX_RETENTION_HOURS: int(1, 720, 1),
    OUTBOX_DEAD_LETTER_RETENTION_DAYS: int(1, 3650, 30),
    PROJECT_ACTIVITY_RETENTION_MONTHS: int(1, 120, 12),
    RETENTION_INTERVAL_MS: int(1000, 86_400_000, 3_600_000),
    HOMEPAGE_CHECK_INTERVAL_MS: int(1000, 86_400_000, 60_000),
    // How old a project's homepage check may get before it is checked again.
    HOMEPAGE_RECHECK_HOURS: int(1, 8760, 24),
    // @ui-start
    UI_DIST_PATH: z.string().optional(),
    // The UI's login client in Tereo; unset, /ui-config.json answers 404 and
    // the UI cannot sign anyone in.
    UI_CLIENT_ID: z.string().min(1).max(64).optional(),
    // Tereo as browsers reach it, when TEREO_URL is an internal address.
    UI_TEREO_URL: z.url().optional(),
    // @ui-end
  })
  .superRefine((val, ctx) => {
    if (!val.ENCRYPTION_KEYS.has(val.ENCRYPTION_KEY_ID)) {
      ctx.addIssue({
        code: "custom",
        path: ["ENCRYPTION_KEY_ID"],
        message: "ENCRYPTION_KEY_ID must name a key in ENCRYPTION_KEYS",
      });
    }
    if (!val.CURSOR_KEYS.has(val.CURSOR_KEY_ID)) {
      ctx.addIssue({
        code: "custom",
        path: ["CURSOR_KEY_ID"],
        message: "CURSOR_KEY_ID must name a key in CURSOR_KEYS",
      });
    }
    if (val.NODE_ENV === "production" && val.TRUST_PROXY === "true") {
      ctx.addIssue({
        code: "custom",
        path: ["TRUST_PROXY"],
        message:
          "TRUST_PROXY cannot be 'true' in production: it lets any client choose its IP",
      });
    }
  });

export type Env = z.infer<typeof EnvSchema>;

// An empty value counts as unset, so `FOO=` in .env falls back to the default.
export const parseEnv = (input: NodeJS.ProcessEnv): Env => {
  const result = EnvSchema.safeParse(
    Object.fromEntries(Object.entries(input).filter(([, v]) => v !== ""))
  );
  if (!result.success) {
    const problems = result.error.issues
      .map((i) => `  ${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new Error(`Invalid environment:\n${problems}`);
  }
  return result.data;
};

const env = parseEnv(process.env);

export default env;
