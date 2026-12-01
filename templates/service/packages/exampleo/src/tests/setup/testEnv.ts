import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import { parse } from "dotenv";

const fixture = (name: string) =>
  fileURLToPath(new URL(`../fixtures/${name}`, import.meta.url));

const shared = {
  NODE_ENV: "test",
  LOG_LEVEL: "silent",
  TEREO_CLIENT_ID: "exampleo",
  // Test-only key; production keys come from the deployment's secret store.
  ENCRYPTION_KEYS: "k1:ws3Sb/YssjEL7PfkB9dFUsE02Z2t4+xEQlDHAANL8CI=",
  ENCRYPTION_KEY_ID: "k1",
  CURSOR_KEYS: "c1:oSjW1SKzN4BJFlJEmaE6V/7bw5I4PL71kQxHRF4mtgE=",
  CURSOR_KEY_ID: "c1",
  UI_DIST_PATH: fixture("ui-dist"), // @ui-ignore
  UI_CLIENT_ID: "exampleo-ui", // @ui-ignore
};

// Nothing listens on port 1: a unit test that reaches for a database, Redis or
// Tereo fails at once instead of touching a real one.
export const loadUnitTestEnv = (): Record<string, string> => ({
  ...shared,
  DATABASE_URL: "postgresql://unit:unit@127.0.0.1:1/unit",
  REDIS_URL: "redis://127.0.0.1:1",
  TEREO_URL: "http://127.0.0.1:1",
  TEREO_CLIENT_SECRET: "unit",
  REQUEST_HANDLER_KEY: "unit-request-handler-key-0123456789abcdef",
});

/**
 * The stack docker-compose.test.yml starts: its own Postgres, Redis and a
 * released Tereo, on the ports below. TEST_DATABASE_URL, TEST_REDIS_URL,
 * TEST_TEREO_URL and TEST_PORT point the suite elsewhere.
 */
export const loadTestEnv = (): Record<string, string> => {
  const secrets = parse(readFileSync(fixture("tereo-test.env"), "utf8"));
  const port = process.env.TEST_PORT ?? "4041";
  return {
    ...shared,
    ...secrets,
    PORT: port,
    DATABASE_URL:
      process.env.TEST_DATABASE_URL ??
      "postgresql://exampleo:exampleo@127.0.0.1:5472/exampleo_test",
    REDIS_URL: process.env.TEST_REDIS_URL ?? "redis://127.0.0.1:6419/1",
    TEREO_URL: process.env.TEST_TEREO_URL ?? "http://127.0.0.1:4031",
    TEREO_CLIENT_SECRET: secrets.EXAMPLEO_CLIENT_SECRET,
    REQUEST_HANDLER_KEY: "test-request-handler-key-0123456789abcdef",
    TEST_BASE_URL: `http://127.0.0.1:${port}`,
    // Short enough for the tests to see a revoked token's socket close.
    SOCKET_RECHECK_INTERVAL_MS: "1000",
    SOCKET_MAX_PER_USER: "3",
  };
};
