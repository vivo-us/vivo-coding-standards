import { getStatus } from "./controllers.js";
import { Router } from "express";

const statusRouter = Router();

statusRouter.get("/", getStatus);

export default statusRouter;
