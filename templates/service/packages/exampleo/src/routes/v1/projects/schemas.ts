import { defineList } from "../../../utils/cursor.js";
import { z } from "zod";
import {
  assertSafeUrlShape,
  BlockedUrlError,
} from "../../../utils/ssrfGuard.js";

// Checked again, after DNS, when the worker fetches it.
export const HomepageUrlSchema = z
  .string()
  .max(2048)
  .superRefine((value, ctx) => {
    try {
      assertSafeUrlShape(value);
    } catch (err) {
      if (!(err instanceof BlockedUrlError)) throw err;
      ctx.addIssue({ code: "custom", message: err.message });
    }
  });

export const ApiTokenSchema = z.string().min(1).max(1000);

export const projectsList = defineList({
  // Ids are UUIDv7, so id order is creation order.
  sortFields: { createdAt: "id", name: "name" },
  defaultSort: "createdAt",
  // An organization's projects are few enough to count on request.
  total: true,
  filters: {
    name: {
      operators: ["equals", "contains", "startsWith"],
      schema: z.string().max(255),
    },
    createdBy: { operators: ["equals", "in"], schema: z.guid() },
    // Projects the user created, updated, archived or restored: not a column
    // of the project, so it is answered from the activity.
    changedBy: {
      operators: ["equals", "in"],
      schema: z.guid(),
      toWhere: (condition) => ({ activity: { some: { userId: condition } } }),
    },
    createdAt: {
      operators: ["gt", "gte", "lt", "lte"],
      schema: z.iso.datetime({ offset: true }).transform((v) => new Date(v)),
    },
  },
});

export const ListProjectsQuerySchema = projectsList.schema({
  // Not z.coerce.boolean(), which reads "false" as true.
  includeArchived: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
});

export const CreateProjectSchema = z.strictObject({
  name: z.string().trim().min(1).max(255),
  description: z.string().max(2000).nullable().default(null),
  homepageUrl: HomepageUrlSchema.nullable().default(null),
  apiToken: ApiTokenSchema.nullable().default(null),
});

export type ListProjectsQuery = z.infer<typeof ListProjectsQuerySchema>;
export type CreateProjectInput = z.infer<typeof CreateProjectSchema>;
