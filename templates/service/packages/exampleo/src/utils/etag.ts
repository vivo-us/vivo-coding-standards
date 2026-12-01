import { PreconditionFailedError } from "./errors.js";
import { createHash } from "node:crypto";

/** A strong ETag over the representation the API returns. */
export const etagOf = (representation: unknown): string =>
  `"${createHash("sha256").update(JSON.stringify(representation)).digest("base64url").slice(0, 27)}"`;

/**
 * Refuses the write when `If-Match` names no current version. Weak tags
 * never match (RFC 9110 13.1.1); an absent header lets the write through.
 */
export const assertIfMatch = (
  ifMatch: string | undefined,
  currentEtag: string
): void => {
  if (ifMatch === undefined) return;
  const tags = ifMatch.split(",").map((t) => t.trim());
  if (tags.includes("*") || tags.includes(currentEtag)) return;
  throw new PreconditionFailedError();
};
