import type { NextFunction, Request, Response } from "express";
import { isReservedPath, uiDistPath } from "../../utils/ui.js";
import path from "node:path";

// Client-side routes get the app shell; reserved paths fall through to the
// API's 404 so a mistyped API call never answers with HTML.
export const serveAppShell = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  if (
    !uiDistPath ||
    (req.method !== "GET" && req.method !== "HEAD") ||
    isReservedPath(req.path)
  ) {
    return next();
  }
  res.setHeader("Cache-Control", "no-cache");
  res.sendFile(path.join(uiDistPath, "index.html"));
};
