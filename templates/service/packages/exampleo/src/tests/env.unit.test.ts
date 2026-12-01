// @module-tag unit
// @module-tag platform
import { describe, expect, it } from "vitest";
import { parseEnv } from "../env.js";

const minimal = {
  DATABASE_URL: "postgresql://u:p@localhost:5432/db",
  REDIS_URL: "redis://localhost:6379",
  TEREO_URL: "http://localhost:4031",
  TEREO_CLIENT_SECRET: "secret",
  REQUEST_HANDLER_KEY: "k".repeat(32),
  ENCRYPTION_KEYS: `k1:${Buffer.alloc(32, 1).toString("base64")}`,
  ENCRYPTION_KEY_ID: "k1",
  CURSOR_KEYS: `c1:${Buffer.alloc(32, 2).toString("base64")}`,
  CURSOR_KEY_ID: "c1",
};

describe("parseEnv", () => {
  it("applies the defaults", () => {
    expect(parseEnv(minimal)).toMatchObject({
      ROLE: "all",
      PORT: 4041,
      WORKER_HEALTH_PORT: 4042,
      TEREO_CLIENT_ID: "exampleo",
      CORS_ORIGINS: [],
    });
  });

  it("treats an empty value as unset", () => {
    expect(parseEnv({ ...minimal, PORT: "" }).PORT).toBe(4041);
  });

  it.each([
    ["DATABASE_URL", { DATABASE_URL: undefined }],
    ["ROLE", { ROLE: "both" }],
    ["REQUEST_HANDLER_KEY", { REQUEST_HANDLER_KEY: "short" }],
    ["TRUST_PROXY", { NODE_ENV: "production", TRUST_PROXY: "true" }],
    ["ENCRYPTION_KEYS", { ENCRYPTION_KEYS: "k1:dG9vLXNob3J0" }],
    ["ENCRYPTION_KEY_ID", { ENCRYPTION_KEY_ID: "k9" }],
    ["CURSOR_KEYS", { CURSOR_KEYS: "c1:dG9vLXNob3J0" }],
    ["CURSOR_KEY_ID", { CURSOR_KEY_ID: "c9" }],
  ])("refuses an invalid %s", (name, change) => {
    expect(() => parseEnv({ ...minimal, ...change })).toThrow(name);
  });

  it("splits CORS_ORIGINS", () => {
    expect(
      parseEnv({ ...minimal, CORS_ORIGINS: "http://a.test, http://b.test" })
        .CORS_ORIGINS
    ).toEqual(["http://a.test", "http://b.test"]);
  });
});
