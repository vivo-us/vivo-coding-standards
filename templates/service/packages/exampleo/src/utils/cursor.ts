import { BadRequestError } from "./errors.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const encodeCursor = (id: string): string =>
  Buffer.from(id, "utf8").toString("base64url");

export const decodeCursor = (cursor: string): string => {
  const id = Buffer.from(cursor, "base64url").toString("utf8");
  if (!UUID.test(id))
    throw new BadRequestError("invalid_cursor", "Invalid cursor");
  return id;
};
