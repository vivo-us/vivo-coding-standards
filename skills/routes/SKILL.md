---
name: routes
description: Route layout standards for this service's Express routers (src/routes). Use when adding, moving, renaming or reviewing a route, router, controller, route schema or route-local middleware; when deciding where a new endpoint's files go or what order to register routes in; or when routeLayout.unit.test.ts fails.
paths:
  - packages/<service>/src/routes/**
---

# Route Layout

The folder tree under `src/routes` mirrors the URL, one folder per segment, and every folder has the
same files. `src/tests/conventions/routeLayout.unit.test.ts` enforces the mechanical rules;
registration order is checked in review.

## The Tree

`routes/index.ts` is the root. It mounts `/health` (`routes/health/`) and the service's API under
`/v1` (`routes/v1/`). `routes/v1/index.ts` mounts the API areas, each with its own body-size limit.
**A new API route goes under `routes/v1/`.** Anything that serves a UI is registered last.

<!-- project: list what routes/index.ts and routes/v1/index.ts mount in this service, e.g.
`routes/v1/index.ts` mounts `projects/`, `members/`, `events/`. Name any root-level protocol
endpoints (`/oauth`, `/.well-known`) and the UI catch-all if the service has them. -->

Authentication goes **once**, on the router above everything it protects (the `/v1` router, or an
area router where areas differ), never on individual routes. Permission gates go on each route.

## Files in a Folder

| File                       | Holds                                                                                                           | Never holds                                        |
| -------------------------- | --------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| `index.ts`                 | Exactly one `Router()` and its `router.<verb>/use(…)` calls                                                     | Function definitions (no `=>`, no `function`)      |
| `controllers.ts`           | Handlers — functions that answer the request                                                                    | Routers, route registration                        |
| `schemas.ts`               | Zod schemas and their `z.infer` types                                                                           | — (the only file that calls `z.*`)                 |
| `middleware.ts`            | Middleware used only by this folder's routes (ownership or access guards, upload wrappers, archived-row guards) | Middleware several areas share → `src/middleware/` |
| `utils.ts`, `events.ts`, … | Other helpers, if needed                                                                                        | Routes                                             |

A controller shared with a nested route stays in the parent's `controllers.ts`; the nested
`index.ts` imports it from `../controllers.js`.

## `:param` Folders

Every `:param` is its own folder, named for the **singular** of what it addresses, and mounted one
segment at a time:

| URL                                      | Folders                            |
| ---------------------------------------- | ---------------------------------- |
| `/projects/:projectId`                   | `projects/project/`                |
| `/projects/:projectId/members/:memberId` | `projects/project/members/member/` |
| `/entity/:entityType/:entityId`          | `entity/entity-type/entity/`       |
| `/*objectKey`                            | `objects/object/`                  |

- Parent: `router.use("/:projectId", projectRouter)` — a single-segment path, always `use`.
- Item: `Router({ mergeParams: true })`, its own routes at `"/"`.
- Never a `:param` in a verb route (`router.delete("/:userId", …)`) or inside a longer path
  (`router.use("/by-id/:id", …)`).
- Folder names match the URL segment, kebab-case (`signing-keys/`, `read-state/`). The only
  exception is a segment that can't be a folder name: `/.well-known` lives in `well-known/` (a dot
  folder is hidden).

## Registration Order

Within an `index.ts`, most specific first:

1. Path-less middleware — `router.use(guard)`
2. Static paths — sub-routers (`/members`) and actions (`/archive`, `/restore`, `/default`)
3. `:param` mounts — `router.use("/:id", itemRouter)`, after the statics so `/default` is never an id
4. Generic `/` routes — `GET /`, `POST /`, `PATCH /`, `DELETE /`

HEAD before GET on the same path (Express otherwise answers HEAD with the GET handler).

<!-- project: list any deliberate exceptions here, each with its reason — e.g. a route mounted
before the area's authentication because it carries its own credential. Delete if none. -->

## Example — `/v1/projects`

`GET|POST /`, `GET /default`, `GET|PATCH /:projectId`, `POST /:projectId/archive`,
`GET|POST /:projectId/members`, with an access guard on every `:projectId` route:

```
v1/projects/
├── index.ts  controllers.ts  schemas.ts        # list, create, /default
└── project/                                    # /:projectId
    ├── index.ts  controllers.ts  schemas.ts    # get, update, /archive; ProjectParamsSchema
    ├── middleware.ts                           # guardProjectAccess
    └── members/
        ├── index.ts  controllers.ts  schemas.ts
        └── member/                             # /:memberId
            └── index.ts  controllers.ts  schemas.ts
```

```typescript
// v1/projects/index.ts
const projectsRouter = Router();

projectsRouter.get(
  "/default",
  requirePermission("<service>.projects.read"),
  getDefaultProject
);

projectsRouter.use("/:projectId", projectRouter);

projectsRouter.get(
  "/",
  requirePermission("<service>.projects.read"),
  listProjects
);
projectsRouter.post(
  "/",
  requirePermission("<service>.projects.write"),
  createProject
);

export default projectsRouter;

// v1/projects/project/index.ts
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

There is no `DELETE /:projectId` here: a row other rows or audit entries point at is archived, not
deleted. Add a delete route only for rows nothing references.

## Common Mistakes

| Mistake                                  | Symptom                                                        | Fix                                                                                                      |
| ---------------------------------------- | -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Item router without `mergeParams`        | `req.params.projectId` is `undefined`; validation 400s         | `Router({ mergeParams: true })`                                                                          |
| `/:id` mounted before `/default`         | `/default` reaches the item router as an id                    | Statics first                                                                                            |
| Guard written inline in `index.ts`       | `routeLayout.unit.test.ts`: "defines no functions in index.ts" | Move it to `middleware.ts`                                                                               |
| `z.guid().safeParse(id)` in a controller | "builds Zod schemas only in schemas.ts"                        | Export the schema from `schemas.ts`                                                                      |
| Authentication added on a single route   | Inconsistent 401s; the generated permissions test flags it     | It belongs on the router above                                                                           |
| Moving a folder and hand-fixing imports  | A parent still imports the old (now leaf) router; routes 404   | Re-check every parent `index.ts` import after a move, then run `npm run test:unit` and the route's tests |

Related: `backend` (validation, errors, auth, db, outbox), `openapi` (spec paths for new routes),
`test`.
