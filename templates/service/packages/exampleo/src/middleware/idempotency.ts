import { ConflictError, ValidationError } from "../utils/errors.js";
import type { Request, RequestHandler, Response } from "express";
import type { Prisma } from "../utils/db/prisma.js";
import { logger } from "../utils/logger.js";
import { createHash } from "node:crypto";
import db from "../utils/db/index.js";
import { callerOf } from "./auth.js";
import env from "../env.js";

const KEY = /^[\x21-\x7e]{1,255}$/;

const requestHash = (req: Request): string =>
  createHash("sha256")
    .update(JSON.stringify([req.method, req.originalUrl, req.body ?? null]))
    .digest("hex");

// Stores the response before it is sent, so a retry that arrives once the
// client has it finds it, whichever pod it reaches.
const recordResponse = (res: Response, id: string) => {
  const send = res.json.bind(res);
  res.json = (body: unknown) => {
    const status = res.statusCode;
    const stored =
      status < 500
        ? db.idempotencyKeys.complete(id, status, body as Prisma.InputJsonValue)
        : db.idempotencyKeys.release(id);
    void stored
      .catch((err: unknown) => {
        logger.error({ err }, "Storing an idempotent response failed");
      })
      .finally(() => send(body));
    return res;
  };
};

/**
 * Honours an `Idempotency-Key` header: the first request with a key runs and
 * its response is kept; a retry with the same key and request gets that
 * response again, marked `Idempotent-Replayed: true`. Keys are per caller.
 */
export const idempotent: RequestHandler = async (req, res, next) => {
  const key = req.header("Idempotency-Key");
  if (key === undefined) return next();
  if (!KEY.test(key)) {
    throw new ValidationError(
      "Idempotency-Key must be 1 to 255 visible ASCII characters"
    );
  }
  const { userId } = callerOf(req);
  const hash = requestHash(req);

  const claimed = await db.idempotencyKeys.claim({
    userId,
    key,
    method: req.method,
    path: req.originalUrl,
    requestHash: hash,
    ttlHours: env.IDEMPOTENCY_KEY_TTL_HOURS,
  });
  if (claimed) {
    recordResponse(res, claimed);
    return next();
  }

  const stored = await db.idempotencyKeys.find(userId, key);
  if (!stored) {
    throw new ConflictError(
      "The request with this Idempotency-Key is being retried; try again",
      "idempotency_key_in_progress"
    );
  }
  if (stored.requestHash !== hash) {
    throw new ConflictError(
      "This Idempotency-Key was used with a different request",
      "idempotency_key_reused"
    );
  }
  if (stored.statusCode === null) {
    throw new ConflictError(
      "A request with this Idempotency-Key is still running",
      "idempotency_key_in_progress"
    );
  }
  res.setHeader("Idempotent-Replayed", "true");
  res.status(stored.statusCode).json(stored.responseBody);
};
