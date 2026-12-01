// @module-tag unit
// @module-tag platform
// @module-tag security
import { describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";
import {
  DecryptionError,
  needsReseal,
  open,
  seal,
} from "../../utils/encryption.js";

const k1 = randomBytes(32);
const k2 = randomBytes(32);

describe("seal and open", () => {
  it("round-trips, and never shows the plaintext", () => {
    const keys = new Map([["k1", k1]]);
    const sealed = seal("secret-token", "project:a:apiToken", keys, "k1");
    expect(sealed).not.toContain("secret-token");
    expect(sealed.startsWith("k1.")).toBe(true);
    expect(open(sealed, "project:a:apiToken", keys)).toBe("secret-token");
  });

  it("refuses a value moved to another context", () => {
    const keys = new Map([["k1", k1]]);
    const sealed = seal("secret-token", "project:a:apiToken", keys, "k1");
    expect(() => open(sealed, "project:b:apiToken", keys)).toThrow(
      DecryptionError
    );
  });

  it("refuses a tampered value", () => {
    const keys = new Map([["k1", k1]]);
    const [id, iv, tag, ct] = seal("x", "c", keys, "k1").split(".");
    const flipped = `${ct[0] === "A" ? "B" : "A"}${ct.slice(1)}`;
    expect(() => open([id, iv, tag, flipped].join("."), "c", keys)).toThrow(
      DecryptionError
    );
  });

  it("opens values sealed under an older key after rotation", () => {
    const old = seal("x", "c", new Map([["k1", k1]]), "k1");
    const rotated = new Map([
      ["k1", k1],
      ["k2", k2],
    ]);
    expect(open(old, "c", rotated)).toBe("x");
    expect(needsReseal(old, "k2")).toBe(true);
    expect(needsReseal(seal("x", "c", rotated, "k2"), "k2")).toBe(false);
  });

  it("refuses a value whose key is gone", () => {
    const sealed = seal("x", "c", new Map([["k1", k1]]), "k1");
    expect(() => open(sealed, "c", new Map([["k2", k2]]))).toThrow(
      DecryptionError
    );
  });
});
