import { AsyncLocalStorage } from "node:async_hooks";
import type { RequestHandler } from "express";
import { randomUUID } from "node:crypto";

const store = new AsyncLocalStorage<{ requestId: string }>();

// A client's own id is kept only in this shape, since it is echoed into logs.
const CLIENT_REQUEST_ID = /^[A-Za-z0-9._:-]{1,64}$/;

export const getRequestId = (): string | undefined =>
  store.getStore()?.requestId;

export const requestId: RequestHandler = (req, res, next) => {
  const given = req.headers["x-request-id"];
  const id =
    typeof given === "string" && CLIENT_REQUEST_ID.test(given)
      ? given
      : randomUUID();
  res.setHeader("X-Request-ID", id);
  store.run({ requestId: id }, next);
};
