import { getLiveness, getReadiness } from "./controllers.js";
import { Router } from "express";

const healthRouter = Router();

healthRouter.get("/live", getLiveness);
healthRouter.get("/ready", getReadiness);

healthRouter.get("/", getReadiness);

export default healthRouter;
