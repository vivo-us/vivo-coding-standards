import { formatDuration, parseDuration } from "../index.js";
import type { Unit, DurationError } from "../index.js";
import { describe, expectTypeOf, it } from "vitest";

describe("public types", () => {
  it("parseDuration takes a string and returns a number", () => {
    expectTypeOf(parseDuration).parameters.toEqualTypeOf<[string]>();
    expectTypeOf(parseDuration).returns.toEqualTypeOf<number>();
  });

  it("formatDuration takes a number and returns a string", () => {
    expectTypeOf(formatDuration).parameters.toEqualTypeOf<[number]>();
    expectTypeOf(formatDuration).returns.toEqualTypeOf<string>();
  });

  it("Unit is the closed set of unit suffixes", () => {
    expectTypeOf<Unit>().toEqualTypeOf<"w" | "d" | "h" | "m" | "s" | "ms">();
  });

  it("DurationError carries the rejected input", () => {
    expectTypeOf<DurationError["input"]>().toEqualTypeOf<string>();
    expectTypeOf<DurationError>().toExtend<Error>();
  });
});
