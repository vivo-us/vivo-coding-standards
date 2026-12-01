import { parseDuration } from "../parseDuration.js";
import { describe, expect, it } from "vitest";
import { DurationError } from "../errors.js";

describe("parseDuration", () => {
  it.each([
    ["90s", 90_000],
    ["1h30m", 5_400_000],
    ["1.5d", 129_600_000],
    ["2w", 1_209_600_000],
    ["250ms", 250],
    ["1m15ms", 60_015],
    [" 5m ", 300_000],
  ])("parses %j", (input, expected) => {
    expect(parseDuration(input)).toBe(expected);
  });

  it.each(["", "   ", "5", "5x", "m5", "1h 30m", "-5m"])(
    "rejects %j",
    (input) => {
      expect(() => parseDuration(input)).toThrow(DurationError);
    }
  );

  it("reports the original input on the error", () => {
    try {
      parseDuration("5y");
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(DurationError);
      expect((err as DurationError).input).toBe("5y");
    }
  });
});
