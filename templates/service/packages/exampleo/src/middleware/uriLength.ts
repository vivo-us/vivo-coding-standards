import { sendError, UriTooLongError } from "../utils/errors.js";
import type { NextFunction, Request, Response } from "express";

// Bytes of the path as sent, percent-encoding included. The longest path a
// route takes is a project id; the query string is bounded by Node's header limit.
export const MAX_PATH_BYTES = 2048;

// Answered here, before any other middleware or the error handler's log line
// walks a path that long.
export const uriLength = (req: Request, res: Response, next: NextFunction) => {
  const queryAt = req.url.indexOf("?");
  const path = queryAt === -1 ? req.url : req.url.slice(0, queryAt);
  if (Buffer.byteLength(path) <= MAX_PATH_BYTES) return next();
  sendError(res, new UriTooLongError());
};
