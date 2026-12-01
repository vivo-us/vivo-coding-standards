export const UNITS = {
  w: 7 * 24 * 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
  h: 60 * 60 * 1000,
  m: 60 * 1000,
  s: 1000,
  ms: 1,
} as const;

export type Unit = keyof typeof UNITS;

// Largest first, so formatting emits "1h30m" rather than "90m".
export const UNITS_DESCENDING = Object.keys(UNITS) as Unit[];
