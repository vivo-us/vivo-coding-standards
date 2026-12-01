import type RequestHandler from "@dianemo/core";
import { buildClientName } from "@dianemo/core";
import type {
  CreateClientData,
  ErrorClassifier,
  OAuth2Credentials,
} from "@dianemo/core/client/types";

export const EXAMPLEO_TEMPLATE = "exampleo";

export interface ExampleoCredentials extends OAuth2Credentials {
  /** Where the client credentials are exchanged for a token. */
  tereoUrl: string;
}

declare module "@dianemo/core" {
  interface ClientTemplates {
    exampleo: ExampleoCredentials;
  }
}

export interface ClientNames {
  /** Authenticated with the caller's own client credentials. */
  service: string;
  /** `service` without retries after a 5xx or a dropped connection. */
  serviceOnce: string;
  /** No authentication of its own; each request brings a person's token. */
  person: string;
  personOnce: string;
}

const ONCE = "once";

// The token is cached under the client name, so the name carries the client
// id; percent-encoding keeps `:` and whitespace out of the name segment.
export const instanceIdFor = (clientId: string): string =>
  `sdk-${encodeURIComponent(clientId)}`;

export const clientNames = (clientId: string): ClientNames => {
  const service = buildClientName(EXAMPLEO_TEMPLATE, {
    instanceId: instanceIdFor(clientId),
    organizationId: null,
  });
  return {
    service,
    serviceOnce: `${service}:${ONCE}`,
    person: `${service}:person`,
    personOnce: `${service}:person:${ONCE}`,
  };
};

// A 4xx is the caller's to handle, so the handler logs it at debug only.
const MUTED_STATUSES = Array.from({ length: 100 }, (_, i) => 400 + i).filter(
  (status) => status !== 429
);

// After a 5xx or a dropped connection a create may already have happened.
const classifyWrite: ErrorClassifier = (error) =>
  !error.response || error.response.status >= 500
    ? { action: "fail" }
    : undefined;

export const registerExampleoTemplate = async (
  handler: RequestHandler
): Promise<void> => {
  await handler.registerClientTemplate(
    EXAMPLEO_TEMPLATE,
    (creds): CreateClientData[] => {
      const name = buildClientName(EXAMPLEO_TEMPLATE, creds);
      const shared = {
        rateLimit: [
          {
            type: "requestLimit" as const,
            interval: 1000,
            tokensToAdd: 100,
            maxTokens: 100,
          },
        ],
        requestOptions: {
          defaults: { baseURL: creds.baseUrl.replace(/\/+$/, "") },
        },
        httpStatusCodesToMute: MUTED_STATUSES,
        subClients: [
          { name: ONCE, retryOptions: { classifyError: classifyWrite } },
        ],
      };
      return [
        {
          name,
          ...shared,
          authentication: {
            type: "oauth2",
            clientId: creds.clientId,
            clientSecret: creds.clientSecret,
            refreshConfig: {
              url: `${creds.tereoUrl.replace(/\/+$/, "")}/oauth/token`,
              dataLocation: "urlEncodedForm",
              useBasicAuth: true,
              data: {
                grant_type: "client_credentials",
                client_id: creds.clientId,
              },
            },
          },
        },
        { name: `${name}:person`, ...shared },
      ];
    }
  );
};
