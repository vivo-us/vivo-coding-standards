import { isAxiosError, isCancel, type AxiosInstance } from "axios";
import { useApi } from "@tereo-io/react";

/** The server's name in the sign-in config's `apis`. It serves this UI, so its base is the page's origin. */
export const EXAMPLEO_API = "exampleo";

/** The server's API client: sends the access token and renews it. */
export const useExampleoApi = (): AxiosInstance => useApi(EXAMPLEO_API);

export interface ApiIssue {
  path: string;
  message: string;
}

/** A failed request, in the one shape screens handle. */
export interface ApiError {
  /** Null when no response came back. */
  status: number | null;
  /** The server's `error` code (`not_found`), or `network`, `cancelled`, `unknown`. */
  code: string;
  message: string;
  issues: ApiIssue[];
  /** The request's id, for a bug report; the server logs every line under it. */
  requestId?: string;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

export const isApiError = (err: unknown): err is ApiError =>
  isRecord(err) &&
  !(err instanceof Error) &&
  typeof err.code === "string" &&
  "status" in err;

const issuesOf = (value: unknown): ApiIssue[] =>
  Array.isArray(value)
    ? value.filter(isRecord).map((issue) => ({
        path: String(issue.path ?? ""),
        message: String(issue.message ?? ""),
      }))
    : [];

/** Reads the server's error body (`error`, `error_description`, `issues`, `request_id`). */
export const toApiError = (err: unknown): ApiError => {
  if (isApiError(err)) return err;
  if (!isAxiosError(err)) {
    return {
      status: null,
      code: "unknown",
      message: err instanceof Error ? err.message : String(err),
      issues: [],
    };
  }
  if (isCancel(err)) {
    return {
      status: null,
      code: "cancelled",
      message: "The request was cancelled",
      issues: [],
    };
  }
  const res = err.response;
  if (!res) {
    return {
      status: null,
      code: "network",
      message:
        "Exampleo could not be reached. Check your connection and try again.",
      issues: [],
    };
  }
  const body = isRecord(res.data) ? res.data : {};
  const header: unknown = res.headers?.["x-request-id"];
  const requestId =
    typeof body.request_id === "string"
      ? body.request_id
      : typeof header === "string"
        ? header
        : undefined;
  return {
    status: res.status,
    code: typeof body.error === "string" ? body.error : `http_${res.status}`,
    message:
      typeof body.error_description === "string"
        ? body.error_description
        : `The request failed (${res.status})`,
    issues: issuesOf(body.issues),
    ...(requestId && { requestId }),
  };
};

/** Errors a person can act on by reading the message; anything else needs the request id. */
export const isExpectedError = (error: ApiError): boolean =>
  error.status !== null &&
  error.status < 500 &&
  !error.code.startsWith("http_");

/** The server's message for one form field, if it gave one. */
export const issueFor = (
  error: ApiError | null | undefined,
  path: string
): string | undefined => error?.issues.find((i) => i.path === path)?.message;
