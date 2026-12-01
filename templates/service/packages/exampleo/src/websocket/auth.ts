import { PERMISSIONS } from "../definitions/tereoDeclaration.js";
import type { ConnectRefusal } from "@exampleo-io/sdk";
import type { Caller } from "../middleware/auth.js";
import { hasPermission } from "@tereo-io/sdk";
import { getTereo } from "../utils/tereo.js";

export class SocketRefusal extends Error {
  constructor(public code: ConnectRefusal) {
    super(code);
  }
}

/** The caller a token stands for, as `requireAuth` reads a request's. */
export const callerOfToken = async (
  token: string
): Promise<{ caller: Caller; exp: number | null }> => {
  const res = await getTereo().auth.introspectToken(token);
  if (!res.active) throw new SocketRefusal("unauthorized");
  if (!res.org_id) throw new SocketRefusal("organization_required");
  return {
    caller: {
      userId: res.user_id,
      organizationId: res.org_id,
      permissions: res.permissions ?? [],
      clientId: res.client_id,
    },
    exp: res.exp ?? null,
  };
};

export const readsProjects = (caller: Caller): boolean =>
  hasPermission(caller.permissions, PERMISSIONS.projectsRead);
