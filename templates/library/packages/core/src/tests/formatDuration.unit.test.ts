import { formatDuration } from "../formatDuration.js";
import { parseDuration } from "../parseDuration.js";
import { describe, expect, it } from "vitest";
import { DurationError } from "../errors.js";

describe("formatDuration", () => {
  it.each([
    [0, "0s"],
    [250, "250ms"],
    [90_000, "1m30s"],
    [5_400_000, "1h30m"],
    [694_861_001, "1w1d1h1m1s1ms"],
  ])("formats %d as %j", (ms, expected) => {
    expect(formatDuration(ms)).toBe(expected);
  });

  it.each([-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects %d",
    (ms) => {
      expect(() => formatDuration(ms)).toThrow(DurationError);
    }
  );

  it("round-trips through parseDuration", () => {
    for (const ms of [1, 999, 61_000, 86_400_001, 1_234_567_890]) {
      expect(parseDuration(formatDuration(ms))).toBe(ms);
    }
  });
});
