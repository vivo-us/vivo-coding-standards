import { TEST_CLIENTS, type TestClientName } from "./pure/testClients.js";

const tokens = new Map<TestClientName, string>();

const basicAuth = (clientId: string, secret: string) =>
  `Basic ${Buffer.from(`${clientId}:${secret}`).toString("base64")}`;

const secretOf = (name: TestClientName): string => {
  const secret = process.env[TEST_CLIENTS[name].secretFrom];
  if (!secret) throw new Error(`${TEST_CLIENTS[name].secretFrom} is not set`);
  return secret;
};

/**
 * A real access token from Tereo for one of the test clients the test
 * provisioning document declares (`support/pure/testClients.ts`), through
 * client_credentials. Cached for the file: Tereo's tokens last an hour.
 */
/** A new token for the test client, never cached: for a test that revokes it. */
export const freshClientToken = async (
  name: TestClientName
): Promise<string> => {
  const client = TEST_CLIENTS[name];
  const res = await fetch(`${process.env.TEREO_URL}/oauth/token`, {
    method: "POST",
    headers: {
      Authorization: basicAuth(client.clientId, secretOf(name)),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ grant_type: "client_credentials" }),
  });
  if (!res.ok) {
    throw new Error(
      `Tereo refused a token for ${client.clientId}: ${res.status} ${await res.text()}`
    );
  }
  return ((await res.json()) as { access_token: string }).access_token;
};

/**
 * A real access token from Tereo for one of the test clients the test
 * provisioning document declares (`support/pure/testClients.ts`), through
 * client_credentials. Cached for the file: Tereo's tokens last an hour.
 */
export const getClientToken = async (name: TestClientName): Promise<string> => {
  const cached = tokens.get(name);
  if (cached) return cached;
  const token = await freshClientToken(name);
  tokens.set(name, token);
  return token;
};

/** Revokes the token at Tereo, as its client (RFC 7009). */
export const revokeToken = async (
  name: TestClientName,
  token: string
): Promise<void> => {
  const res = await fetch(`${process.env.TEREO_URL}/oauth/revoke`, {
    method: "POST",
    headers: {
      Authorization: basicAuth(TEST_CLIENTS[name].clientId, secretOf(name)),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ token }),
  });
  if (!res.ok) throw new Error(`Tereo refused to revoke: ${res.status}`);
};

/** The Tereo user a test client acts as: its service account. */
export const userIdOf = async (name: TestClientName): Promise<string> => {
  const res = await fetch(`${process.env.TEREO_URL}/oauth/introspect`, {
    method: "POST",
    headers: {
      Authorization: basicAuth("exampleo", process.env.EXAMPLEO_CLIENT_SECRET!),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ token: await getClientToken(name) }),
  });
  return ((await res.json()) as { user_id: string }).user_id;
};
