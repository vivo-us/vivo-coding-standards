import { UNITS, UNITS_DESCENDING } from "./units.js";
import { DurationError } from "./errors.js";

/** Formats milliseconds as the shortest duration `parseDuration` reads back, e.g. `"1h30m"`. */
export function formatDuration(ms: number): string {
  if (!Number.isInteger(ms) || ms < 0) {
    throw new DurationError(
      "Duration must be a non-negative whole number of milliseconds",
      String(ms)
    );
  }
  if (ms === 0) return "0s";

  let rest = ms;
  let out = "";
  for (const unit of UNITS_DESCENDING) {
    const count = Math.floor(rest / UNITS[unit]);
    if (count > 0) {
      out += `${count}${unit}`;
      rest -= count * UNITS[unit];
    }
  }
  return out;
}
