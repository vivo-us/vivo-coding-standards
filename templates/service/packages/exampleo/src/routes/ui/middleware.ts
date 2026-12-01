import type { NextFunction, Request, Response } from "express";
import { uiDistPath } from "../../utils/ui.js";
import express from "express";
import path from "node:path";

const passThrough = (_req: Request, _res: Response, next: NextFunction) =>
  next();

// Vite content-hashes everything under assets/, so it can be cached for good;
// other files keep their names across builds.
const serveBuild = (distPath: string) => {
  const assetsDir = path.join(distPath, "assets") + path.sep;
  return express.static(distPath, {
    index: false,
    redirect: false,
    setHeaders: (res, filePath) => {
      res.setHeader(
        "Cache-Control",
        filePath.startsWith(assetsDir)
          ? "public, max-age=31536000, immutable"
          : "no-cache"
      );
    },
  });
};

export const uiFiles = uiDistPath ? serveBuild(uiDistPath) : passThrough;
