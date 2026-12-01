// @module-tag unit
// @module-tag platform
import { decodeCursor, encodeCursor } from "../../utils/cursor.js";
import { describe, expect, it } from "vitest";

describe("cursor", () => {
  it("round-trips an id", () => {
    const id = "01937c5e-8f2a-7b3c-9d4e-5f6a7b8c9d0e";
    expect(decodeCursor(encodeCursor(id))).toBe(id);
  });

  it.each(["", "not-a-cursor", encodeCursor("not-a-uuid")])(
    "refuses %j with 400 invalid_cursor",
    (cursor) => {
      expect(() => decodeCursor(cursor)).toThrow(
        expect.objectContaining({ statusCode: 400, code: "invalid_cursor" })
      );
    }
  );
});
