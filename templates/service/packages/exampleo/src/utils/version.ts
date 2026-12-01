import { readFileSync } from "node:fs";

// src/ under tsx and dist/ once built are both one level below the package.
export const VERSION: string = JSON.parse(
  readFileSync(new URL("../../package.json", import.meta.url), "utf8")
).version;
