import { requireAuth, requireFreshAuth } from "../../middleware/auth.js";
import projectsRouter from "./projects/index.js";
import statusRouter from "./status/index.js";
import express, { Router } from "express";
import meRouter from "./me/index.js";
import {
  rateLimitCaller,
  rateLimitPreAuth,
} from "../../middleware/rateLimit.js";

const v1Router = Router();

v1Router.use(rateLimitPreAuth);

v1Router.use("/status", statusRouter);
v1Router.use("/me", requireFreshAuth, rateLimitCaller, meRouter);
v1Router.use(
  "/projects",
  requireAuth,
  rateLimitCaller,
  express.json({ limit: "100kb" }),
  projectsRouter
);

export default v1Router;
