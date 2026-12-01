import { PERMISSIONS } from "../../../definitions/tereoDeclaration.js";
import { requirePermission } from "../../../middleware/auth.js";
import { idempotent } from "../../../middleware/idempotency.js";
import { createProject, listProjects } from "./controllers.js";
import projectRouter from "./project/index.js";
import { Router } from "express";

const projectsRouter = Router();

projectsRouter.use("/:projectId", projectRouter);

projectsRouter.get(
  "/",
  requirePermission(PERMISSIONS.projectsRead),
  listProjects
);
projectsRouter.post(
  "/",
  requirePermission(PERMISSIONS.projectsWrite),
  idempotent,
  createProject
);

export default projectsRouter;
