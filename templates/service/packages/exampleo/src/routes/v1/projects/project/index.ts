import { PERMISSIONS } from "../../../../definitions/tereoDeclaration.js";
import { requirePermission } from "../../../../middleware/auth.js";
import { idempotent } from "../../../../middleware/idempotency.js";
import activityRouter from "./activity/index.js";
import { Router } from "express";
import {
  archiveProject,
  getProject,
  restoreProject,
  updateProject,
} from "./controllers.js";

const projectRouter = Router({ mergeParams: true });

projectRouter.use("/activity", activityRouter);
projectRouter.post(
  "/archive",
  requirePermission(PERMISSIONS.projectsArchive),
  idempotent,
  archiveProject
);
projectRouter.post(
  "/restore",
  requirePermission(PERMISSIONS.projectsArchive),
  idempotent,
  restoreProject
);

projectRouter.get("/", requirePermission(PERMISSIONS.projectsRead), getProject);
projectRouter.patch(
  "/",
  requirePermission(PERMISSIONS.projectsWrite),
  updateProject
);

export default projectRouter;
