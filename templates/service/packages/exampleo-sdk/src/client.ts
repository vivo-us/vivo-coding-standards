import { clientNames, EXAMPLEO_TEMPLATE, instanceIdFor } from "./template.js";
import { send, segment, type CallContext } from "./send.js";
import { redisBackend } from "@dianemo/backend-redis";
import { exampleoPlugin } from "./plugin.js";
import RequestHandler from "@dianemo/core";
import type { Redis } from "ioredis";
import type {
  CreateProjectInput,
  ListActivityOptions,
  ListFilter,
  ListProjectsOptions,
  Me,
  Page,
  Project,
  ProjectActivity,
  Status,
  UpdateProjectInput,
  WriteOptions,
} from "./types.js";

/** A list's options as query parameters, `filter` as `filter[<key>]`. */
const listQuery = <T extends { filter?: ListFilter }>({
  filter,
  ...options
}: T): Record<string, string | number | boolean | undefined> => ({
  ...(options as Record<string, string | number | boolean | undefined>),
  ...Object.fromEntries(
    Object.entries(filter ?? {}).map(([k, v]) => [`filter[${k}]`, v])
  ),
});

const writeHeaders = (options: WriteOptions = {}): Record<string, string> => ({
  ...(options.ifMatch ? { "If-Match": options.ifMatch } : {}),
  ...(options.idempotencyKey
    ? { "Idempotency-Key": options.idempotencyKey }
    : {}),
});

export type ExampleoClientOptions = {
  /** Exampleo's base URL. */
  url: string;
  /** Tereo's base URL, where the client credentials are exchanged. */
  tereoUrl: string;
  clientId: string;
  clientSecret: string;
  /** Forwarded as `X-Request-ID` on every call. */
  getRequestId?: () => string | undefined;
} & (
  | { handler: RequestHandler }
  | { redis: Redis; requestHandlerKey: string; production?: boolean }
);

const buildCalls = (ctx: CallContext) => ({
  status: {
    get: () =>
      send<Status>(ctx, { method: "GET", path: "/v1/status", anonymous: true }),
  },
  me: {
    get: () => send<Me>(ctx, { method: "GET", path: "/v1/me" }),
  },
  projects: {
    list: (options: ListProjectsOptions = {}) =>
      send<Page<Project>>(ctx, {
        method: "GET",
        path: "/v1/projects",
        query: listQuery(options),
      }),
    get: async (id: string) =>
      send<Project>(ctx, {
        method: "GET",
        path: `/v1/projects/${segment(id)}`,
      }),
    create: (input: CreateProjectInput, options?: WriteOptions) =>
      send<Project>(ctx, {
        method: "POST",
        path: "/v1/projects",
        body: input,
        // Without a key a retried create could make a second project.
        once: !options?.idempotencyKey,
        headers: writeHeaders(options),
      }),
    update: async (
      id: string,
      input: UpdateProjectInput,
      options?: WriteOptions
    ) =>
      send<Project>(ctx, {
        method: "PATCH",
        path: `/v1/projects/${segment(id)}`,
        body: input,
        headers: writeHeaders(options),
      }),
    archive: async (id: string, options?: WriteOptions) =>
      send<Project>(ctx, {
        method: "POST",
        path: `/v1/projects/${segment(id)}/archive`,
        headers: writeHeaders(options),
      }),
    restore: async (id: string, options?: WriteOptions) =>
      send<Project>(ctx, {
        method: "POST",
        path: `/v1/projects/${segment(id)}/restore`,
        headers: writeHeaders(options),
      }),
    activity: async (id: string, options: ListActivityOptions = {}) =>
      send<Page<ProjectActivity>>(ctx, {
        method: "GET",
        path: `/v1/projects/${segment(id)}/activity`,
        query: listQuery(options),
      }),
  },
});

export type ExampleoCalls = ReturnType<typeof buildCalls>;

export interface ExampleoClient extends ExampleoCalls {
  /** The same calls, made with a person's bearer token instead of the client's own credentials. */
  withToken(token: string): ExampleoCalls;
  start(): Promise<void>;
  stop(): Promise<void>;
}

const fail = (message: string): never => {
  throw new Error(`@exampleo-io/sdk: ${message}`);
};

export const createExampleoClient = (
  options: ExampleoClientOptions
): ExampleoClient => {
  const ownsHandler = !("handler" in options);
  const handler =
    "handler" in options
      ? options.handler
      : new RequestHandler({
          key: options.requestHandlerKey,
          backend: redisBackend(options.redis),
          priority: options.production ? 2 : 1,
          // The client id keeps two services on one Redis apart, while
          // replicas of one service share tokens and rate limits.
          keyPrefix: `@exampleo-io/sdk:${options.clientId}`,
        });

  if (handler.getRegisteredPlugins().includes(exampleoPlugin.name)) {
    fail("an exampleo client is already registered on this handler");
  }
  handler.use(exampleoPlugin);

  const credentials = {
    instanceId: instanceIdFor(options.clientId),
    organizationId: null,
    baseUrl: options.url,
    tereoUrl: options.tereoUrl,
    clientId: options.clientId,
    clientSecret: options.clientSecret,
  };
  const addClient = (h: RequestHandler) =>
    h.addLocalTemplateClient(EXAMPLEO_TEMPLATE, credentials);
  handler.registerStartupHook(addClient);

  const names = clientNames(options.clientId);
  const ctx: CallContext = {
    transport: { handler, names, getRequestId: options.getRequestId },
  };

  return {
    ...buildCalls(ctx),
    withToken(token) {
      if (typeof token !== "string" || token === "")
        fail("withToken needs a token");
      return buildCalls({ ...ctx, token });
    },
    async start() {
      if (handler.getMetadata().status !== "started") await handler.start();
      if (!handler.getMetadata().registeredClients.includes(names.service)) {
        await addClient(handler);
      }
    },
    async stop() {
      if (ownsHandler) await handler.stop();
    },
  };
};
