// @module-tag int
// @module-tag platform
import { prisma, withStatementTimeout } from "../../../utils/db/prisma.js";
import { toAppError } from "../../../utils/errors.js";
import { describe, expect, it } from "vitest";

describe("statement timeouts", () => {
  it("gives every connection the default statement_timeout", async () => {
    const [{ statement_timeout }] = await prisma.$queryRaw<
      { statement_timeout: string }[]
    >`SHOW statement_timeout`;
    expect(statement_timeout).toBe("30s");
  });

  it("cuts off a query over the timeout, as a 503 query_timeout", async () => {
    const started = Date.now();
    const err = await withStatementTimeout(
      200,
      (tx) => tx.$queryRaw`SELECT pg_sleep(5)::text`
    ).catch((e: unknown) => e);

    expect(Date.now() - started).toBeLessThan(3000);
    expect(toAppError(err)).toMatchObject({
      statusCode: 503,
      code: "query_timeout",
    });
  });
});
