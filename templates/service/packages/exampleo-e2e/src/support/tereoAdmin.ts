import type { APIRequestContext, APIResponse } from "@playwright/test";
import { e2e } from "../config.js";

const json = async <T>(response: APIResponse): Promise<T> => {
  if (!response.ok()) {
    throw new Error(
      `${response.url()} → ${response.status()}: ${await response.text()}`
    );
  }
  return (await response.json()) as T;
};

/** Tereo's first-run setup: the first admin and the default organization. Idempotent. */
export const completeSetup = async (request: APIRequestContext) => {
  const status = await json<{ setupComplete: boolean }>(
    await request.get(`${e2e.tereoURL}/v1/setup/status`)
  );
  if (status.setupComplete) return;
  await json(
    await request.post(`${e2e.tereoURL}/v1/setup`, {
      data: {
        token: e2e.setupToken,
        admin: e2e.admin,
        organization: e2e.organization,
      },
    })
  );
};

/** The few admin calls the setup needs, as the signed-in admin. */
export class TereoAdmin {
  constructor(
    private readonly request: APIRequestContext,
    private readonly token: string
  ) {}

  private get headers() {
    return { Authorization: `Bearer ${this.token}` };
  }

  private url(path: string) {
    return `${e2e.tereoURL}/v1/admin/${path}`;
  }

  /** A person with a password, found again by email when an earlier run made them. */
  async ensureUser(input: {
    email: string;
    name: string;
    password: string;
  }): Promise<string> {
    const found = await json<{ data: { id: string; email: string }[] }>(
      await this.request.get(this.url("users"), {
        headers: this.headers,
        params: { "filter[email]": input.email, "filter[email_op]": "equals" },
      })
    );
    const existing = found.data.find((u) => u.email === input.email);
    if (existing) return existing.id;
    const created = await json<{ id?: string; user?: { id: string } }>(
      await this.request.post(this.url("users"), {
        headers: this.headers,
        data: { userType: "human", ...input },
      })
    );
    return created.user?.id ?? created.id!;
  }

  /** Makes the user a member of Tereo's default organization, which their tokens then carry. */
  async joinDefaultOrganization(userId: string) {
    const org = await json<{ id: string }>(
      await this.request.get(this.url("organizations/default"), {
        headers: this.headers,
      })
    );
    const res = await this.request.post(
      this.url(`organizations/${org.id}/members`),
      { headers: this.headers, data: { userId } }
    );
    // An earlier run's member already.
    if (res.status() !== 409) await json(res);
  }

  async roleId(name: string): Promise<string> {
    const body = await json<{ data: { id: string; name: string }[] }>(
      await this.request.get(this.url("roles"), {
        headers: this.headers,
        params: { "filter[name]": name, "filter[name_op]": "equals" },
      })
    );
    const role = body.data.find((r) => r.name === name);
    if (!role) throw new Error(`Tereo has no role ${name}`);
    return role.id;
  }

  /** Replaces the user's global roles. */
  async setRoles(userId: string, roleIds: string[]) {
    await json(
      await this.request.put(this.url(`users/${userId}/roles`), {
        headers: this.headers,
        data: { roleIds },
      })
    );
  }
}
