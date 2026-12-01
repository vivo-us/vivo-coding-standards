import { serveAppShell } from "./controllers.js";
import { uiFiles } from "./middleware.js";
import { Router } from "express";

const uiRouter = Router();

uiRouter.use(uiFiles);
uiRouter.use(serveAppShell);

export default uiRouter;
