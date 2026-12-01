import pino, { type LoggerOptions } from "pino";
import { getRequestId } from "./requestId.js";
import { trace } from "@opentelemetry/api";
import env from "../env.js";

export const SERVICE_NAME = "exampleo";

export const logContext = (): Record<string, string> => {
  const context: Record<string, string> = {};
  const requestId = getRequestId();
  if (requestId) context.request_id = requestId;
  const span = trace.getActiveSpan()?.spanContext();
  if (span && span.traceId !== "00000000000000000000000000000000") {
    context.trace_id = span.traceId;
    context.span_id = span.spanId;
  }
  return context;
};

const options: LoggerOptions = {
  level: env.LOG_LEVEL,
  base: { service: SERVICE_NAME },
  timestamp: pino.stdTimeFunctions.isoTime,
  formatters: { level: (label) => ({ level: label }) },
  messageKey: "message",
  mixin: logContext,
};

export const logger = pino(
  env.NODE_ENV === "development"
    ? {
        ...options,
        transport: {
          target: "pino-pretty",
          options: {
            colorize: true,
            ignore: "pid,hostname",
            messageKey: "message",
          },
        },
      }
    : options
);
