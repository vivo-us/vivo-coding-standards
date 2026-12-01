import uiRouter from "./ui/index.js"; // @ui-ignore
import healthRouter from "./health/index.js";
import v1Router from "./v1/index.js";
import { Router } from "express";

const router = Router();

router.use("/health", healthRouter);
router.use("/v1", v1Router);
router.use(uiRouter); // @ui-ignore

export default router;
