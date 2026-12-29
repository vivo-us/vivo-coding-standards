import axios, { type AxiosResponse } from "axios";

export interface UiConfig {
  /** Tereo's base URL as the browser reaches it, without a trailing slash. */
  tereoUrl: string;
  /** The UI's login client in Tereo. */
  clientId: string;
}

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConfigError";
  }
}

export const CONFIG_PATH = "/ui-config.json";

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

export const parseConfig = (body: unknown): UiConfig => {
  if (!isRecord(body)) throw new ConfigError(`${CONFIG_PATH} is not an object`);
  const { tereoUrl, clientId } = body;
  if (typeof clientId !== "string" || clientId === "") {
    throw new ConfigError(`${CONFIG_PATH} has no clientId`);
  }
  if (typeof tereoUrl !== "string" || !URL.canParse(tereoUrl)) {
    throw new ConfigError(`${CONFIG_PATH} has no valid tereoUrl`);
  }
  const url = new URL(tereoUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new ConfigError(`${CONFIG_PATH}'s tereoUrl is not http(s)`);
  }
  return {
    tereoUrl: `${url.origin}${url.pathname}`.replace(/\/+$/, ""),
    clientId,
  };
};

/**
 * The sign-in settings the server publishes. Read at run time, so one build
 * serves every deploy, each with its own Tereo.
 */
export const loadConfig = async (): Promise<UiConfig> => {
  let res: AxiosResponse<unknown>;
  try {
    // Plain axios: this runs before sign-in, so Tereo's instance isn't there yet.
    res = await axios.get<unknown>(CONFIG_PATH, {
      headers: { Accept: "application/json" },
      validateStatus: () => true,
    });
  } catch {
    throw new ConfigError("Exampleo could not be reached");
  }
  if (res.status === 404) {
    throw new ConfigError(
      "Sign-in is not configured on this Exampleo: set UI_CLIENT_ID to the UI's login client in Tereo"
    );
  }
  if (res.status < 200 || res.status >= 300) {
    throw new ConfigError(`${CONFIG_PATH} answered ${res.status}`);
  }
  return parseConfig(res.data);
};
