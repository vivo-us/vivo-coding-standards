import type { DianemoResponse, RequestConfig } from "@dianemo/core";
import { ExampleoError, errorFromResponse } from "./errors.js";
import type { ClientNames } from "./template.js";
import type RequestHandler from "@dianemo/core";

export interface Transport {
  handler: RequestHandler;
  names: ClientNames;
  getRequestId?: () => string | undefined;
}

export interface CallContext {
  transport: Transport;
  /** A person's bearer token; absent means the caller's own client credentials. */
  token?: string;
}

export interface SendOptions {
  method: "GET" | "POST" | "PATCH";
  path: string;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  /** Never retried after a 5xx or a dropped connection. */
  once?: boolean;
  /** Sends no Authorization header and needs no token. */
  anonymous?: boolean;
  headers?: Record<string, string>;
}

export const segment = (value: string): string => {
  if (value === "" || value === "." || value === "..") {
    throw new ExampleoError(`Invalid path segment "${value}"`, {
      status: null,
      code: "invalid_input",
    });
  }
  return encodeURIComponent(value);
};

const clientFor = (ctx: CallContext, options: SendOptions): string => {
  const { names } = ctx.transport;
  const person = ctx.token !== undefined || options.anonymous;
  if (person) return options.once ? names.personOnce : names.person;
  return options.once ? names.serviceOnce : names.service;
};

export const send = async <T>(
  ctx: CallContext,
  options: SendOptions
): Promise<T> => {
  const headers: Record<string, string> = { ...options.headers };
  if (ctx.token !== undefined && !options.anonymous) {
    headers.Authorization = `Bearer ${ctx.token}`;
  }
  const requestId = ctx.transport.getRequestId?.();
  if (requestId) headers["X-Request-ID"] = requestId;

  const params = Object.fromEntries(
    Object.entries(options.query ?? {}).filter(([, v]) => v !== undefined)
  );
  const config: RequestConfig = {
    clientName: clientFor(ctx, options),
    requestName: `exampleo.${options.method} ${options.path}`,
    method: options.method,
    url: options.path,
    headers,
    ...(Object.keys(params).length > 0 ? { params } : {}),
    ...(options.body !== undefined ? { data: options.body } : {}),
  };

  let response: DianemoResponse;
  try {
    response = await ctx.transport.handler.handleRequest(config);
  } catch (err) {
    const failed = (err as { response?: DianemoResponse } | null)?.response;
    if (failed && typeof failed.status === "number") {
      throw errorFromResponse(failed);
    }
    throw new ExampleoError(err instanceof Error ? err.message : String(err), {
      status: null,
      code: "unreachable",
    });
  }
  return response.data as T;
};
