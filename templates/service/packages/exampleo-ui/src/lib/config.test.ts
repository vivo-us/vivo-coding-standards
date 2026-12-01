// @module-tag unit
// @module-tag platform
import { ConfigError, parseConfig } from "./config";
import { describe, expect, it } from "vitest";

describe("parseConfig", () => {
  it("reads Tereo's URL, without a trailing slash, and the login client", () => {
    expect(
      parseConfig({ tereoUrl: "https://tereo.example.com/", clientId: "ui" })
    ).toEqual({ tereoUrl: "https://tereo.example.com", clientId: "ui" });
  });

  it.each([
    ["no object", null],
    ["no client", { tereoUrl: "https://tereo.example.com" }],
    ["no URL", { clientId: "ui", tereoUrl: "tereo" }],
    ["not http", { clientId: "ui", tereoUrl: "ftp://tereo.example.com" }],
  ])("refuses %s", (_case, body) => {
    expect(() => parseConfig(body)).toThrow(ConfigError);
  });
});
