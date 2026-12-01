import type { NextFunction, Request, Response } from "express";
import { prismaErrorToAppError } from "./prismaErrors.js";
import { MaxRetriesPerRequestError } from "ioredis";
import { getRequestId } from "./requestId.js";
import { HttpError } from "@tereo-io/sdk";
import { logger } from "./logger.js";

export interface ValidationIssue {
  path: string;
  message: string;
}

export class AppError extends Error {
  constructor(
    public statusCode: number,
    public code: string,
    message: string,
    public details?: Record<string, unknown>,
    public headers?: Record<string, string>
  ) {
    super(message);
    this.name = "AppError";
  }
}

export class ValidationError extends AppError {
  constructor(message: string, issues: ValidationIssue[] = []) {
    super(400, "invalid_request", message, { issues });
    this.name = "ValidationError";
  }
}

export class BadRequestError extends AppError {
  constructor(code: string, message: string) {
    super(400, code, message);
    this.name = "BadRequestError";
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Unauthorized") {
    super(401, "unauthorized", message);
    this.name = "UnauthorizedError";
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "Forbidden", code = "forbidden") {
    super(403, code, message);
    this.name = "ForbiddenError";
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Not found") {
    super(404, "not_found", message);
    this.name = "NotFoundError";
  }
}

export class ConflictError extends AppError {
  constructor(message: string, code = "conflict") {
    super(409, code, message);
    this.name = "ConflictError";
  }
}

export class PreconditionFailedError extends AppError {
  constructor(message = "The resource has changed since it was read") {
    super(412, "precondition_failed", message);
    this.name = "PreconditionFailedError";
  }
}

export class PayloadTooLargeError extends AppError {
  constructor() {
    super(413, "payload_too_large", "Request body is too large");
    this.name = "PayloadTooLargeError";
  }
}

export class UriTooLongError extends AppError {
  constructor() {
    super(414, "uri_too_long", "Request URL is too long");
    this.name = "UriTooLongError";
  }
}

export class TooManyRequestsError extends AppError {
  constructor(retryAfterSeconds: number) {
    super(
      429,
      "too_many_requests",
      "Rate limit exceeded; retry later",
      { retry_after: retryAfterSeconds },
      { "Retry-After": String(retryAfterSeconds) }
    );
    this.name = "TooManyRequestsError";
  }
}

export class QueryTimeoutError extends AppError {
  constructor() {
    super(
      503,
      "query_timeout",
      "The request took too long in the database; retry it shortly",
      undefined,
      { "Retry-After": "1" }
    );
    this.name = "QueryTimeoutError";
  }
}

export class ServiceUnavailableError extends AppError {
  constructor(
    message = "A service this request needs is unavailable; retry it shortly"
  ) {
    super(503, "temporarily_unavailable", message, undefined, {
      "Retry-After": "1",
    });
    this.name = "ServiceUnavailableError";
  }
}

// ioredis's errors for a command that never got an answer: Redis is
// unreachable or stalled (utils/redis.ts bounds both).
const redisUnavailableError = (err: unknown): AppError | null =>
  err instanceof MaxRetriesPerRequestError ||
  (err instanceof Error &&
    (err.message === "Command timed out" ||
      err.message === "Connection is closed."))
    ? new ServiceUnavailableError()
    : null;

// The SDK's auth middleware throws these; anything else from it is a failed
// call to Tereo, which the client must not see.
const LIBRARY_ERROR_STATUS: Record<string, number> = {
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
};

// body-parser's errors carry a string `type` and a 4xx `status`.
const bodyParserError = (err: unknown): AppError | null => {
  const { status, type } = (err ?? {}) as { status?: unknown; type?: unknown };
  if (typeof type !== "string" || typeof status !== "number") return null;
  if (type === "entity.too.large") return new PayloadTooLargeError();
  if (status >= 400 && status < 500) {
    return new ValidationError("Request body could not be read");
  }
  return null;
};

export const toAppError = (err: unknown): AppError => {
  if (err instanceof AppError) return err;
  if (
    err instanceof HttpError &&
    LIBRARY_ERROR_STATUS[err.code] !== undefined &&
    LIBRARY_ERROR_STATUS[err.code] === err.statusCode
  ) {
    return new AppError(err.statusCode, err.code, err.message);
  }
  return (
    bodyParserError(err) ??
    prismaErrorToAppError(err) ??
    redisUnavailableError(err) ??
    new AppError(500, "server_error", "An unexpected error occurred")
  );
};

export const errorHandler = (
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void => {
  const appError = toAppError(err);
  const context = {
    method: req.method,
    path: req.originalUrl.split("?", 1)[0],
    status: appError.statusCode,
  };
  if (appError.statusCode >= 500) {
    logger.error({ ...context, err }, "Request failed");
  } else {
    logger.warn({ ...context, code: appError.code }, appError.message);
  }
  sendError(res, appError);
};

/** Writes the error body; for a refusal answered outside errorHandler. */
export const sendError = (res: Response, appError: AppError): void => {
  if (res.headersSent) {
    res.destroy();
    return;
  }
  for (const [name, value] of Object.entries(appError.headers ?? {})) {
    res.setHeader(name, value);
  }
  res.setHeader("Cache-Control", "no-store");
  res.status(appError.statusCode).json({
    error: appError.code,
    error_description: appError.message,
    ...appError.details,
    request_id: getRequestId(),
  });
};
