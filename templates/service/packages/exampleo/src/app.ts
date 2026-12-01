import { errorHandler, NotFoundError } from "./utils/errors.js";
import { uriLength } from "./middleware/uriLength.js";
import { requestId } from "./utils/requestId.js";
import routes from "./routes/index.js";
import express from "express";
import helmet from "helmet";
import env from "./env.js";
import cors from "cors";

const trustProxy = (value: string): boolean | number | string => {
  if (/^\d+$/.test(value)) return Number(value);
  if (value === "true" || value === "false") return value === "true";
  return value;
};

const app = express();

app.set("trust proxy", trustProxy(env.TRUST_PROXY));
app.disable("x-powered-by");

app.use(requestId);
app.use(uriLength);
app.use(helmet());
app.use(cors({ origin: env.CORS_ORIGINS }));
app.use(routes);

app.use(() => {
  throw new NotFoundError();
});
app.use(errorHandler);

export default app;
