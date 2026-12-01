// @module-tag unit
// @module-tag platform
import { AppError, NotFoundError, toAppError } from "../../utils/errors.js";
import { MaxRetriesPerRequestError } from "ioredis";
import { UnauthorizedError } from "@tereo-io/sdk";
import { describe, expect, it } from "vitest";

describe("toAppError", () => {
  it("keeps an AppError", () => {
    const err = new NotFoundError("Project not found");
    expect(toAppError(err)).toBe(err);
  });

  it("maps the SDK's auth errors to their own status", () => {
    expect(toAppError(new UnauthorizedError("no token"))).toMatchObject({
      statusCode: 401,
      code: "unauthorized",
    });
  });

  it("maps an oversized body to 413", () => {
    const err = Object.assign(new Error("too large"), {
      status: 413,
      type: "entity.too.large",
    });
    expect(toAppError(err)).toMatchObject({ statusCode: 413 });
  });

  it.each([
    [
      "Postgres is unreachable",
      Object.assign(new Error("down"), { code: "P1001" }),
    ],
    ["a Redis command times out", new Error("Command timed out")],
    ["Redis stays unreachable", new MaxRetriesPerRequestError(3)],
  ])("answers 503 when %s", (_case, err) => {
    expect(toAppError(err)).toMatchObject({
      statusCode: 503,
      code: "temporarily_unavailable",
      headers: { "Retry-After": "1" },
    });
  });

  it("hides anything else behind a 500", () => {
    const appError = toAppError(new Error("connection string leaked"));
    expect(appError).toBeInstanceOf(AppError);
    expect(appError).toMatchObject({ statusCode: 500, code: "server_error" });
    expect(appError.message).not.toContain("leaked");
  });
});
