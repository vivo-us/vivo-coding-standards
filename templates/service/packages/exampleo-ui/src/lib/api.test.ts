// @module-tag unit
// @module-tag platform
import { AxiosError, AxiosHeaders, type AxiosResponse } from "axios";
import { isExpectedError, issueFor, toApiError } from "./api";
import { describe, expect, it } from "vitest";

const failed = (
  status: number,
  data: unknown,
  headers: Record<string, string> = {}
) => {
  const config = { headers: new AxiosHeaders() };
  const response = {
    status,
    data,
    headers: new AxiosHeaders(headers),
    config,
  } as AxiosResponse;
  return new AxiosError("failed", "ERR_BAD_REQUEST", config, null, response);
};

describe("toApiError", () => {
  it("reads the server's error body", () => {
    const error = toApiError(
      failed(400, {
        error: "invalid_request",
        error_description: "Invalid request body. name: Too small",
        issues: [{ path: "name", message: "Too small" }],
        request_id: "req-1",
      })
    );
    expect(error).toEqual({
      status: 400,
      code: "invalid_request",
      message: "Invalid request body. name: Too small",
      issues: [{ path: "name", message: "Too small" }],
      requestId: "req-1",
    });
    expect(issueFor(error, "name")).toBe("Too small");
    expect(isExpectedError(error)).toBe(true);
  });

  it("takes the request id from the header when the body has none", () => {
    const error = toApiError(
      failed(502, "Bad Gateway", { "x-request-id": "req-2" })
    );
    expect(error).toMatchObject({
      status: 502,
      code: "http_502",
      requestId: "req-2",
    });
    expect(isExpectedError(error)).toBe(false);
  });

  it("says when the server could not be reached", () => {
    const error = toApiError(new AxiosError("Network Error", "ERR_NETWORK"));
    expect(error).toMatchObject({ status: null, code: "network" });
  });

  it("keeps an error it already read", () => {
    const error = toApiError(failed(404, { error: "not_found" }));
    expect(toApiError(error)).toBe(error);
  });
});
