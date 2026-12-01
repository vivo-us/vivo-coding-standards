import { getUiConfig, serveAppShell } from "./controllers.js";
import { uiFiles, uiSecurityPolicy } from "./middleware.js";
import { Router } from "express";

const uiRouter = Router();

uiRouter.get("/ui-config.json", getUiConfig);
uiRouter.use(uiSecurityPolicy);
uiRouter.use(uiFiles);
uiRouter.use(serveAppShell);

export default uiRouter;
