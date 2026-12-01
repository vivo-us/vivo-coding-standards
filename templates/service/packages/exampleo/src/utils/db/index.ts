import * as idempotencyKeys from "./idempotencyKeys.js";
import * as projectActivity from "./projectActivity.js";
import * as realtimeOutbox from "./realtimeOutbox.js";
import * as coreOutbox from "./coreOutbox.js";
import * as projects from "./projects.js";

const db = {
  projects,
  projectActivity,
  idempotencyKeys,
  realtimeOutbox,
  coreOutbox,
};

export default db;
