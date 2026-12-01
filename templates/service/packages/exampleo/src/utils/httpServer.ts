import type { Server } from "node:http";

// Above the idle timeout of the load balancers in front (60 s on most): the
// balancer must close an idle connection first, or it may reuse one the
// server is closing and the request fails with a reset.
export const KEEP_ALIVE_TIMEOUT_MS = 65_000;

export const tuneHttpServer = (server: Server): void => {
  server.keepAliveTimeout = KEEP_ALIVE_TIMEOUT_MS;
  // Above keepAliveTimeout: it also clocks the idle gap before a reused
  // connection's first header byte.
  server.headersTimeout = KEEP_ALIVE_TIMEOUT_MS + 1000;
  // A whole request, body included.
  server.requestTimeout = 60_000;
};
