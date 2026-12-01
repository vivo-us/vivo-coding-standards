import { EXAMPLEO_TEMPLATE, registerExampleoTemplate } from "./template.js";
import { definePlugin } from "@dianemo/core";

export const exampleoPlugin = definePlugin({
  name: EXAMPLEO_TEMPLATE,
  registerTemplate: registerExampleoTemplate,
  createRequests: (ctx) => ({ handler: ctx.handler }),
});
