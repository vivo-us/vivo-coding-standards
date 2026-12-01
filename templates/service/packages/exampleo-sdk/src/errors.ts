export interface ExampleoErrorInit {
  /** The HTTP status, or null when no response arrived. */
  status: number | null;
  /** Exampleo's `error` code (`not_found`), or `unreachable` when no response arrived. */
  code: string;
  issues?: { path: string; message: string }[];
  requestId?: string;
}

export class ExampleoError extends Error {
  readonly status: number | null;
  readonly code: string;
  readonly issues?: { path: string; message: string }[];
  readonly requestId?: string;

  constructor(message: string, init: ExampleoErrorInit) {
    super(message);
    this.name = "ExampleoError";
    this.status = init.status;
    this.code = init.code;
    this.issues = init.issues;
    this.requestId = init.requestId;
  }
}

const str = (value: unknown): string | undefined =>
  typeof value === "string" && value !== "" ? value : undefined;

// Built from the status and body only: an axios error also carries the
// request's Authorization header.
export const errorFromResponse = (response: {
  status: number;
  data?: unknown;
  headers?: unknown;
}): ExampleoError => {
  const body =
    typeof response.data === "object" && response.data !== null
      ? (response.data as Record<string, unknown>)
      : {};
  const headers = (response.headers ?? {}) as Record<string, unknown>;
  return new ExampleoError(
    str(body.error_description) ?? `HTTP ${response.status}`,
    {
      status: response.status,
      code: str(body.error) ?? `http_${response.status}`,
      issues: Array.isArray(body.issues)
        ? (body.issues as { path: string; message: string }[])
        : undefined,
      requestId: str(headers["x-request-id"]),
    }
  );
};
