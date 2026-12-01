import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import env from "../env.js";

const ALGORITHM = "aes-256-gcm";
const IV_BYTES = 12;

export class DecryptionError extends Error {}

/**
 * Seals `plaintext` under the current key as `<keyId>.<iv>.<tag>.<ciphertext>`.
 * `context` (e.g. `project:<id>:apiToken`) is bound in as associated data, so
 * a sealed value copied to another row or field does not open.
 */
export const seal = (
  plaintext: string,
  context: string,
  keys: Map<string, Buffer> = env.ENCRYPTION_KEYS,
  keyId: string = env.ENCRYPTION_KEY_ID
): string => {
  const key = keys.get(keyId);
  if (!key) throw new Error(`No encryption key ${keyId}`);
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  cipher.setAAD(Buffer.from(context, "utf8"));
  const ciphertext = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  return [keyId, iv, cipher.getAuthTag(), ciphertext]
    .map((part) =>
      typeof part === "string" ? part : part.toString("base64url")
    )
    .join(".");
};

/** Opens a value from `seal`, under whichever key sealed it. */
export const open = (
  sealed: string,
  context: string,
  keys: Map<string, Buffer> = env.ENCRYPTION_KEYS
): string => {
  const [keyId, iv, tag, ciphertext] = sealed.split(".");
  const key = keyId ? keys.get(keyId) : undefined;
  if (!key || !iv || !tag || ciphertext === undefined) {
    throw new DecryptionError("Sealed value is malformed or its key is gone");
  }
  try {
    const decipher = createDecipheriv(
      ALGORITHM,
      key,
      Buffer.from(iv, "base64url")
    );
    decipher.setAAD(Buffer.from(context, "utf8"));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([
      decipher.update(Buffer.from(ciphertext, "base64url")),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    throw new DecryptionError("Sealed value did not authenticate");
  }
};

/** Whether a value sealed under an older key should be sealed again. */
export const needsReseal = (
  sealed: string,
  keyId: string = env.ENCRYPTION_KEY_ID
): boolean => !sealed.startsWith(`${keyId}.`);
