import type { StoredTokens } from "@tereo-io/react";
import type * as TereoReact from "@tereo-io/react";
import { vi } from "vitest";
import axios, {
  AxiosError,
  AxiosHeaders,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from "axios";

const actual = await vi.importActual<typeof TereoReact>("@tereo-io/react");

export interface MockAnswer {
  status: number;
  data?: unknown;
  headers?: Record<string, string>;
}

type Handler = (request: InternalAxiosRequestConfig) => MockAnswer;

export const USER = {
  id: "0193a000-0000-7000-8000-000000000001",
  name: "Ada Lovelace",
  email: "ada@example.com",
  organizationId: "0193a000-0000-7000-8000-0000000000aa",
  permissions: [] as string[],
};

const state = {
  user: { ...USER },
  handler: (() => ({ status: 404 })) as Handler,
  requests: [] as InternalAxiosRequestConfig[],
  tokens: {
    access_token: "access-1",
    token_type: "Bearer",
    expires_in: 3600,
    scope: "openid",
    expiresAt: Date.now() + 3_600_000,
  } as StoredTokens | null,
};

/** The requests the UI sent, oldest first. */
export const requests = state.requests;

/**
 * A request's query parameters, wherever they were set: the kosmeo list hooks
 * put them in the URL, other calls in axios's `params`.
 */
export const queryOf = (request: InternalAxiosRequestConfig) => {
  const query = new URL(request.url ?? "", "http://localhost").searchParams;
  for (const [key, value] of Object.entries(request.params ?? {}))
    if (value !== undefined) query.set(key, String(value));
  return query;
};

/** Signs the test's user in with these permissions. */
export const signInAs = (permissions: string[]) => {
  state.user = { ...USER, permissions };
};

/** How the server answers every request from now on. */
export const answer = (handler: Handler) => {
  state.handler = handler;
};

export const setTokens = (tokens: typeof state.tokens) => {
  state.tokens = tokens;
};

export const resetTereo = () => {
  state.user = { ...USER };
  state.handler = () => ({ status: 404 });
  state.requests.length = 0;
  state.tokens = {
    access_token: "access-1",
    token_type: "Bearer",
    expires_in: 3600,
    scope: "openid",
    expiresAt: Date.now() + 3_600_000,
  };
  refreshTokens.mockClear();
};

// The network boundary: the API client answers from the test's handler, as
// axios would, so the UI's own error handling runs.
const api = axios.create({
  adapter: async (config) => {
    state.requests.push(config);
    const { status, data, headers = {} } = state.handler(config);
    const response: AxiosResponse = {
      status,
      statusText: String(status),
      data,
      headers: new AxiosHeaders(headers),
      config,
    };
    if (status >= 400) {
      throw new AxiosError(
        `Request failed with status code ${status}`,
        AxiosError.ERR_BAD_REQUEST,
        config,
        null,
        response
      );
    }
    return response;
  },
});

export const useApi = () => api;
export const usePublicApi = () => api;

export const useAuth = () => ({
  user: state.user,
  isLoading: false,
  isSignedIn: true,
  isLive: false,
  hasPermission: (required: string) =>
    actual.hasPermission(state.user.permissions, required),
  signIn: vi.fn(),
  signOut: vi.fn(),
  switchOrganization: vi.fn(),
  reloadUser: vi.fn(),
});

export const useCompleteSignIn = () => ({
  complete: vi.fn(),
  error: null,
  isPending: false,
});

export const readTokens = () => state.tokens;
export const hasSession = () => state.tokens !== null;
export const activeConfig = () => ({ tokenExpirationBuffer: 30_000 });
export const refreshTokens = vi.fn(async () => {
  state.tokens = {
    access_token: "access-renewed",
    token_type: "Bearer",
    expires_in: 3600,
    scope: "openid",
    expiresAt: Date.now() + 3_600_000,
  };
  return state.tokens;
});

export const hasPermission = actual.hasPermission;
export const TereoAuthProvider = actual.TereoAuthProvider;
