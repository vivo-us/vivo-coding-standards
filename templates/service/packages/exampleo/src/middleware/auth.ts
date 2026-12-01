import type { Permission } from "../definitions/tereoDeclaration.js";
import type { Request, RequestHandler } from "express";
import { ForbiddenError } from "../utils/errors.js";
import { hasPermission } from "@tereo-io/sdk";
import { getTereo } from "../utils/tereo.js";

export interface Caller {
  /** The Tereo user: a person, or the service account a client acts as. */
  userId: string;
  organizationId: string;
  permissions: string[];
  clientId: string;
}

declare global {
  namespace Express {
    interface Request {
      caller?: Caller;
    }
  }
}

export const requireAuth: RequestHandler = (req, res, next) => {
  void getTereo().auth.requireAuth(req, res, (err?: unknown) => {
    if (err) return next(err);
    const auth = req.auth!;
    if (!auth.organizationId) {
      return next(
        new ForbiddenError(
          "This API needs a token issued for an organization",
          "organization_required"
        )
      );
    }
    req.caller = {
      userId: auth.userId,
      organizationId: auth.organizationId,
      permissions: auth.permissions,
      clientId: auth.clientId,
    };
    next();
  });
};

/**
 * `requireAuth` past the introspection cache: for `GET /v1/me`, which a UI
 * reloads when Tereo says the person's permissions changed, so it must not
 * answer with the ones from before.
 */
export const requireFreshAuth: RequestHandler = (req, res, next) => {
  const token = /^Bearer (.+)$/.exec(req.headers.authorization ?? "")?.[1];
  if (!token) return requireAuth(req, res, next);
  getTereo()
    .auth.invalidateToken(token)
    .then(() => requireAuth(req, res, next), next);
};

export const callerOf = (req: Request): Caller => {
  if (!req.caller) throw new Error("callerOf used before requireAuth");
  return req.caller;
};

export const requirePermission =
  (permission: Permission): RequestHandler =>
  (req, _res, next) => {
    if (!hasPermission(callerOf(req).permissions, permission)) {
      throw new ForbiddenError(`Requires the ${permission} permission`);
    }
    next();
  };
