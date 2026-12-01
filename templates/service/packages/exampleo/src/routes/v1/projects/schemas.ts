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

export const ListProjectsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(25),
  cursor: z.string().min(1).max(200).optional(),
  sortDir: z.enum(["asc", "desc"]).default("desc"),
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
