import { DurationError } from "./errors.js";
import type { Unit } from "./units.js";
import { UNITS } from "./units.js";

// "ms" before "m", or "15ms" would parse as 15 minutes followed by a stray "s".
const PART = /(\d+(?:\.\d+)?)(ms|w|d|h|m|s)/y;

/**
 * Parses a duration such as `"1h30m"`, `"90s"` or `"1.5d"` into milliseconds.
 * Throws {@link DurationError} on anything else, including an empty string.
 */
export function parseDuration(input: string): number {
  const text = input.trim();
  if (text === "") throw new DurationError("Duration is empty", input);

  let total = 0;
  PART.lastIndex = 0;
  while (PART.lastIndex < text.length) {
    const start = PART.lastIndex;
    const match = PART.exec(text);
    if (!match) {
      throw new DurationError(
        `Unexpected "${text.slice(start)}" in duration`,
        input
      );
    }
    total += Number(match[1]) * UNITS[match[2] as Unit];
  }
  return Math.round(total);
}
