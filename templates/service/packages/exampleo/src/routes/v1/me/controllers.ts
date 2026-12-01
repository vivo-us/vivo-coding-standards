import { PERMISSIONS } from "../../../definitions/tereoDeclaration.js";
import { callerOf } from "../../../middleware/auth.js";
import type { Request, Response } from "express";
import { hasPermission } from "@tereo-io/sdk";
import type { Me } from "@exampleo-io/sdk";

// Each declared permission the caller holds, through the hierarchy: a holder
// of `archive` gets `write` and `read` too, so a client can test membership.
export const getMe = (req: Request, res: Response) => {
  const caller = callerOf(req);
  const me: Me = {
    id: caller.userId,
    name: req.auth?.name ?? null,
    email: req.auth?.email ?? null,
    organizationId: caller.organizationId,
    permissions: Object.values(PERMISSIONS).filter((permission) =>
      hasPermission(caller.permissions, permission)
    ),
  };
  res.json(me);
};
