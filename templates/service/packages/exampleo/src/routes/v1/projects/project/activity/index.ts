import { PERMISSIONS } from "../../../../../definitions/tereoDeclaration.js";
import { requirePermission } from "../../../../../middleware/auth.js";
import { listActivity } from "./controllers.js";
import { Router } from "express";

const activityRouter = Router({ mergeParams: true });

activityRouter.get(
  "/",
  requirePermission(PERMISSIONS.projectsRead),
  listActivity
);

export default activityRouter;
