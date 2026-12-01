import { ApiTokenSchema, HomepageUrlSchema } from "../schemas.js";
import { z } from "zod";

export const ProjectParamsSchema = z.object({ projectId: z.guid() });

export const UpdateProjectSchema = z
  .strictObject({
    name: z.string().trim().min(1).max(255).optional(),
    description: z.string().max(2000).nullable().optional(),
    homepageUrl: HomepageUrlSchema.nullable().optional(),
    apiToken: ApiTokenSchema.nullable().optional(),
  })
  .refine((body) => Object.keys(body).length > 0, {
    message: "Give at least one field to change",
  });

export type UpdateProjectInput = z.infer<typeof UpdateProjectSchema>;
