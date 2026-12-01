# Backend Code Examples

A `projects` resource in a service called `<service>`, with a Postgres schema `<schema>`. Paths are
relative to `packages/<service>/`. Names of helpers are the standard ones; a repo that names one
differently says so in its `backend` skill.

## Area Router — `src/routes/v1/index.ts`

Authentication goes once, above every route it protects.

```typescript
import { jsonBody } from "../../middleware/bodyParsers.js";
import { authenticate } from "../../middleware/auth.js";
import projectsRouter from "./projects/index.js";
import { Router } from "express";

const v1Router = Router();

v1Router.use(authenticate);

v1Router.use("/projects", jsonBody("100kb"), projectsRouter);

export default v1Router;
```

## Item Router — `src/routes/v1/projects/project/index.ts`

`mergeParams` exposes `:projectId`. The router file only wires routes; its guards live in the
folder's `middleware.ts`. Static paths before generic `/` routes.

```typescript
import { requirePermission } from "../../../../middleware/auth.js";
import { guardProjectAccess } from "./middleware.js";
import membersRouter from "./members/index.js";
import { Router } from "express";
import { archiveProject, getProject, updateProject } from "./controllers.js";

const projectRouter = Router({ mergeParams: true });

projectRouter.use(guardProjectAccess);

projectRouter.use("/members", membersRouter);
projectRouter.post(
  "/archive",
  requirePermission("<service>.projects.archive"),
  archiveProject
);

projectRouter.get(
  "/",
  requirePermission("<service>.projects.read"),
  getProject
);
projectRouter.patch(
  "/",
  requirePermission("<service>.projects.write"),
  updateProject
);

export default projectRouter;
```

## Route-Local Middleware — `src/routes/v1/projects/project/middleware.ts`

```typescript
// A project in another organization is a 404, so the guard can't be used to probe ids.
export const guardProjectAccess = async (
  req: Request,
  _res: Response,
  next: NextFunction
) => {
  try {
    const { projectId } = validateParams(ProjectParamsSchema, req);
    const caller = callerOf(req);
    const project = await db.projects.findById(projectId);
    if (!project || project.organizationId !== caller.organizationId) {
      throw new NotFoundError("Project not found");
    }
    next();
  } catch (err) {
    next(err);
  }
};
```

## Schemas — `src/routes/v1/projects/schemas.ts`

```typescript
import { z } from "zod";

export const CreateProjectSchema = z.object({
  name: z.string().min(1).max(255),
  slug: z
    .string()
    .min(1)
    .max(100)
    .regex(/^[a-z0-9][a-z0-9-]*$/, "Lowercase letters, numbers and hyphens"),
});

export const ListProjectsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(25),
  cursor: z.string().optional(),
  // Strict parse: z.coerce.boolean() would treat "false" as true.
  includeArchived: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
});

export type CreateProjectInput = z.infer<typeof CreateProjectSchema>;

// src/routes/v1/projects/project/schemas.ts
export const ProjectParamsSchema = z.object({ projectId: z.guid() });
```

## Controller (Create) — `src/routes/v1/projects/controllers.ts`

The audit entry and the webhook event are written in the mutation's transaction (see the `outbox`
skill for the transaction helper and the outbox).

```typescript
import { withTransaction } from "../../../utils/transaction.js";
import { formatProject } from "../../../utils/transformers.js";
import { validateBody } from "../../../utils/validateReq.js";
import { ConflictError } from "../../../utils/errors.js";
import { callerOf } from "../../../middleware/auth.js";
import { CreateProjectSchema } from "./schemas.js";
import { getTereo } from "../../../utils/tereo.js";
import type { Request, Response } from "express";
import db from "../../../utils/db/index.js";

export const createProject = async (req: Request, res: Response) => {
  const caller = callerOf(req);
  const body = validateBody(CreateProjectSchema, req);

  // The unique index spans archived rows, so the check must see them too.
  if (await db.projects.getBySlugAny(caller.organizationId, body.slug)) {
    throw new ConflictError("A project with this slug already exists");
  }

  const project = await withTransaction(async (tx) => {
    const created = await db.projects.create(
      {
        ...body,
        organizationId: caller.organizationId,
        createdBy: caller.userId,
      },
      tx
    );
    await getTereo().outbox.audit(tx, {
      userId: caller.userId,
      organizationId: caller.organizationId,
      action: "CREATE",
      entityType: "Project",
      entityId: created.id,
      entityName: created.name,
    });
    await getTereo().outbox.emit(tx, {
      organizationId: caller.organizationId,
      eventType: "<service>.project.created",
      entityType: "Project",
      entityId: created.id,
      data: formatProject(created),
    });
    return created;
  });

  res.status(201).json(formatProject(project));
};
```

## Database Layer — `src/utils/db/projects.ts`

```typescript
import { Prisma } from "../../../prisma/generated/client/index.js";
import { ConflictError, NotFoundError } from "../errors.js";
import { prisma } from "./prisma.js";

export const get = async (id: string, tx?: Prisma.TransactionClient) => {
  const client = tx ?? prisma;
  const row = await client.project.findFirst({
    where: { id, archivedAt: null },
  });
  if (!row) throw new NotFoundError("Project not found");
  return row;
};

export const findById = (id: string) =>
  prisma.project.findUnique({ where: { id } });

export const list = async (options: {
  organizationId: string;
  take: number;
  after?: string;
  includeArchived: boolean;
}) => {
  const rows = await prisma.project.findMany({
    // The organization and archive filters spread LAST so nothing else can override them.
    where: {
      ...(options.after ? { id: { gt: options.after } } : {}),
      organizationId: options.organizationId,
      ...(options.includeArchived ? {} : { archivedAt: null }),
    },
    orderBy: { id: "asc" },
    // One extra row tells us whether another page exists.
    take: options.take + 1,
  });
  const hasMore = rows.length > options.take;
  return { data: hasMore ? rows.slice(0, options.take) : rows, hasMore };
};

export const archive = async (id: string, tx?: Prisma.TransactionClient) => {
  const client = tx ?? prisma;
  // The archivedAt condition in the WHERE closes the race with a concurrent archive.
  const result = await client.project.updateMany({
    where: { id, archivedAt: null },
    data: { archivedAt: new Date() },
  });
  if (result.count === 0) {
    throw new ConflictError("Project is already archived", "already_archived");
  }
  return client.project.findUniqueOrThrow({ where: { id } });
};
```

Register the file in `src/utils/db/index.ts` (`import * as projects from "./projects.js"`, added to
the default export) — `db` is one object across every table.

## Raw SQL

Every table is schema-qualified.

```typescript
export const incrementUsage = async (
  id: string,
  bytes: bigint,
  tx?: Prisma.TransactionClient
) => {
  const client = tx ?? prisma;
  await client.$executeRaw`
    UPDATE "<schema>"."projects"
    SET "usage_bytes" = "usage_bytes" + ${bytes}::bigint
    WHERE "id" = ${id}::uuid
  `;
};
```

## Prisma Model — `prisma/schema.prisma`

```prisma
model Project {
  id             String    @id @default(uuid(7)) @db.Uuid
  organizationId String    @map("organization_id") @db.Uuid
  name           String    @db.VarChar(255)
  slug           String    @db.VarChar(100)
  archivedAt     DateTime? @map("archived_at")
  createdAt      DateTime  @default(now()) @map("created_at")
  updatedAt      DateTime  @updatedAt @map("updated_at")
  createdBy      String    @map("created_by") @db.Uuid

  members ProjectMember[]

  @@unique([organizationId, slug])
  @@index([organizationId])
  @@index([archivedAt])
  @@map("projects")
  @@schema("<schema>")
}
```

## Environment — `src/env.ts` (condensed)

```typescript
import "./preload.js";
import { z } from "zod";

const bool = (fallback: "true" | "false") =>
  z
    .string()
    .default(fallback)
    .transform((val) => val === "true" || val === "1");

const EnvSchema = z.object({
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
  ROLE: z.enum(["all", "api", "worker"]).default("all"),
  PORT: z.coerce.number().default(4100),
  DATABASE_URL: z.string(),
  REDIS_URL: z.string(),
  TEREO_URL: z.string().url(),
  TEREO_CLIENT_ID: z.string(),
  TEREO_CLIENT_SECRET: z.string(),
  LOG_LEVEL: z
    .enum(["silent", "error", "warn", "info", "debug"])
    .default("info"),
  TRUST_PROXY: bool("false"),
});

export type Env = z.infer<typeof EnvSchema>;

// Empty strings count as unset, so `FOO=` in .env falls back to the default.
const env = EnvSchema.parse(
  Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== ""))
);

export default env;
```
