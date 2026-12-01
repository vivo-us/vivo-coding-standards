import type { TestClientName } from "./pure/testClients.js";
import { getClientToken } from "./principals.js";

export const baseUrl = (): string => {
  const url = process.env.TEST_BASE_URL;
  if (!url) throw new Error("TEST_BASE_URL is not set");
  return url;
};

export interface ApiResponse<T = Record<string, unknown>> {
  status: number;
  body: T;
  headers: Headers;
}

export const api = async <T = Record<string, unknown>>(
  method: string,
  path: string,
  options: { as?: TestClientName; token?: string; body?: unknown } = {}
): Promise<ApiResponse<T>> => {
  const headers: Record<string, string> = {};
  const token =
    options.token ??
    (options.as ? await getClientToken(options.as) : undefined);
  if (token) headers.Authorization = `Bearer ${token}`;
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(`${baseUrl()}${path}`, {
    method,
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const text = await res.text();
  let body: unknown = text;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    // Not JSON: the UI's HTML, for one.
  }
  return { status: res.status, body: body as T, headers: res.headers };
};
