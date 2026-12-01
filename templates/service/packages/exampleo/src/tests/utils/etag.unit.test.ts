// @module-tag unit
// @module-tag platform
import { assertIfMatch, etagOf } from "../../utils/etag.js";
import { describe, expect, it } from "vitest";

const current = etagOf({ id: "a", name: "x" });

describe("assertIfMatch", () => {
  it.each([undefined, current, "*", `"other", ${current}`])(
    "lets %s through",
    (header) => {
      expect(() => assertIfMatch(header, current)).not.toThrow();
    }
  );

  it.each([`"other"`, `W/${current}`])("refuses %s with 412", (header) => {
    expect(() => assertIfMatch(header, current)).toThrow(
      expect.objectContaining({ statusCode: 412, code: "precondition_failed" })
    );
  });

  it("changes when the representation does", () => {
    expect(etagOf({ id: "a", name: "y" })).not.toBe(current);
  });
});
