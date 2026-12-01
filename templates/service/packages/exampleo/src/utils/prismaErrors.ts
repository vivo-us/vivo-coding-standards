import {
  ConflictError,
  NotFoundError,
  QueryTimeoutError,
  ServiceUnavailableError,
  type AppError,
} from "./errors.js";

const codeOf = (err: unknown): string | undefined => {
  const code = (err as { code?: unknown } | null)?.code;
  return typeof code === "string" ? code : undefined;
};

// Raw queries through the driver adapter wrap Postgres's own code in P2010.
const postgresCodeOf = (err: unknown): string | undefined => {
  const cause = (
    err as { meta?: { driverAdapterError?: { cause?: { code?: unknown } } } }
  )?.meta?.driverAdapterError?.cause;
  return typeof cause?.code === "string" ? cause.code : undefined;
};

// Postgres unreachable, timed out, or out of connections: a retry may succeed,
// and readiness stays up through an outage, so each request answers 503.
const DATABASE_UNAVAILABLE = new Set(["P1001", "P1008", "P1017", "P2037"]);

/**
 * The client-facing error for a database error no caller mapped more
 * precisely, or null for one that is a server error.
 */
export const prismaErrorToAppError = (err: unknown): AppError | null => {
  if (postgresCodeOf(err) === "57014") return new QueryTimeoutError();
  const code = codeOf(err);
  if (code && DATABASE_UNAVAILABLE.has(code)) {
    return new ServiceUnavailableError();
  }
  switch (code) {
    case "P2002":
      return new ConflictError(
        "A resource with the same unique value already exists",
        "conflict"
      );
    case "P2003":
      return new ConflictError(
        "The change conflicts with a record this one references",
        "conflict"
      );
    case "P2025":
      return new NotFoundError();
    default:
      return null;
  }
};
