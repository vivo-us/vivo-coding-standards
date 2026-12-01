// @module-tag unit
// @module-tag platform
// @module-tag security
import { describe, expect, it } from "vitest";
import {
  assertSafeUrlShape,
  BlockedUrlError,
  isBlockedAddress,
  safeHeadStatus,
} from "../../utils/ssrfGuard.js";

describe("isBlockedAddress", () => {
  it.each([
    ["127.0.0.1", true],
    ["10.1.2.3", true],
    ["172.20.0.1", true],
    ["192.168.1.1", true],
    ["169.254.169.254", true],
    ["100.64.0.1", true],
    ["0.0.0.0", true],
    ["::1", true],
    ["::ffff:127.0.0.1", true],
    ["fd00::1", true],
    ["fe80::1", true],
    ["not-an-ip", true],
    ["93.184.215.14", false],
    ["2606:4700::1111", false],
  ])("%s → %s", (ip, blocked) => {
    expect(isBlockedAddress(ip)).toBe(blocked);
  });
});

describe("assertSafeUrlShape", () => {
  it.each([
    "ftp://example.com/",
    "http://user:pass@example.com/",
    "http://127.0.0.1/",
    "http://[::1]/",
    "http://169.254.169.254/latest/meta-data",
    "http://localhost:4041/",
    "not a url",
  ])("refuses %s", (url) => {
    expect(() => assertSafeUrlShape(url)).toThrow(BlockedUrlError);
  });

  it("takes a public https URL", () => {
    expect(assertSafeUrlShape("https://example.com/a?b=1").hostname).toBe(
      "example.com"
    );
  });
});

describe("safeHeadStatus", () => {
  it("refuses a host that resolves to a private address, before connecting", async () => {
    const resolve = async () => [{ address: "10.0.0.5", family: 4 }];
    await expect(
      safeHeadStatus("https://innocent.example/", { resolve })
    ).rejects.toThrow(BlockedUrlError);
  });

  it("refuses a host when any of its addresses is private", async () => {
    const resolve = async () => [
      { address: "93.184.215.14", family: 4 },
      { address: "127.0.0.1", family: 4 },
    ];
    await expect(
      safeHeadStatus("https://mixed.example/", { resolve })
    ).rejects.toThrow(BlockedUrlError);
  });
});
