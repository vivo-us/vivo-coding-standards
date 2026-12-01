// @module-tag unit
// @module-tag platform
import { AsyncLocalStorageContextManager } from "@opentelemetry/context-async-hooks";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { context, trace, TraceFlags } from "@opentelemetry/api";
import { logContext } from "../../utils/logger.js";

describe("logContext", () => {
  beforeAll(() => {
    context.setGlobalContextManager(
      new AsyncLocalStorageContextManager().enable()
    );
  });
  afterAll(() => {
    context.disable();
  });

  it("is empty outside a request and a span", () => {
    expect(logContext()).toEqual({});
  });

  it("carries the active span's trace_id and span_id", () => {
    const span = trace.wrapSpanContext({
      traceId: "0af7651916cd43dd8448eb211c80319c",
      spanId: "b7ad6b7169203331",
      traceFlags: TraceFlags.SAMPLED,
    });
    context.with(trace.setSpan(context.active(), span), () => {
      expect(logContext()).toEqual({
        trace_id: "0af7651916cd43dd8448eb211c80319c",
        span_id: "b7ad6b7169203331",
      });
    });
  });
});
