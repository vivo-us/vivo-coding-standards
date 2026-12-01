// @module-tag int
// @module-tag realtime
import { TEST_ORGANIZATION_ID } from "../support/pure/testClients.js";
import { publishProjectChanged } from "../../utils/realtime.js";
import { withTransaction } from "../../utils/transaction.js";
import { projectRoom, type Project } from "@exampleo-io/sdk";
import { afterEach, describe, expect, it } from "vitest";
import { api } from "../support/http.js";
import { randomUUID } from "node:crypto";
import {
  freshClientToken,
  getClientToken,
  revokeToken,
} from "../support/principals.js";
import {
  closeSockets,
  collectMessages,
  connectSocket,
  sleep,
  waitUntil,
} from "../support/socket.js";

const createProject = async () =>
  (
    await api<Project>("POST", "/v1/projects", {
      as: "writer",
      body: { name: `Socket ${randomUUID()}` },
    })
  ).body;

afterEach(() => {
  closeSockets();
});

describe("socket handshake", () => {
  it("refuses a connection without a token", async () => {
    await expect(connectSocket()).rejects.toThrow("unauthorized");
  });

  it("refuses a token Tereo does not know", async () => {
    await expect(connectSocket("not-a-real-token")).rejects.toThrow(
      "unauthorized"
    );
  });

  it("accepts a real token", async () => {
    const socket = await connectSocket(await getClientToken("reader"));
    expect(socket.connected).toBe(true);
  });

  it("refuses a user's connection past SOCKET_MAX_PER_USER", async () => {
    const token = await getClientToken("archiver");
    for (let i = 0; i < 3; i++) await connectSocket(token);
    await expect(connectSocket(token)).rejects.toThrow("too_many_connections");
  });
});

describe("socket messages", () => {
  it("tells a reader in the organization that a project changed, after the change commits", async () => {
    const socket = await connectSocket(await getClientToken("reader"));
    const received = collectMessages(socket);

    const project = await createProject();

    await waitUntil(() => received.some((m) => m.id === project.id));
    expect(received).toContainEqual({
      type: "project.changed",
      id: project.id,
    });
  });

  it("sends nothing for a change that rolled back", async () => {
    const socket = await connectSocket(await getClientToken("reader"));
    const received = collectMessages(socket);
    const rolledBack = randomUUID();
    const committed = randomUUID();

    await withTransaction(async (tx) => {
      await publishProjectChanged(tx, {
        id: rolledBack,
        organizationId: TEST_ORGANIZATION_ID,
      });
      throw new Error("abort");
    }).catch(() => undefined);
    await withTransaction((tx) =>
      publishProjectChanged(tx, {
        id: committed,
        organizationId: TEST_ORGANIZATION_ID,
      })
    );

    await waitUntil(() => received.some((m) => m.id === committed));
    expect(received.some((m) => m.id === rolledBack)).toBe(false);
  });

  it("sends nothing to a client without exampleo.projects.read", async () => {
    const socket = await connectSocket(await getClientToken("none"));
    const received = collectMessages(socket);
    const project = await createProject();
    // The reader's socket shows the message went out.
    const reader = await connectSocket(await getClientToken("reader"));
    const readerReceived = collectMessages(reader);
    await api("PATCH", `/v1/projects/${project.id}`, {
      as: "writer",
      body: { name: "Renamed" },
    });
    await waitUntil(() => readerReceived.some((m) => m.id === project.id));
    expect(received).toEqual([]);
  });
});

describe("socket subscriptions", () => {
  it("subscribes a reader to a project's room", async () => {
    const project = await createProject();
    const socket = await connectSocket(await getClientToken("reader"));
    expect(
      await socket.emitWithAck("subscribe", projectRoom(project.id))
    ).toEqual({
      ok: true,
    });
  });

  it("refuses a subscription without exampleo.projects.read", async () => {
    const project = await createProject();
    const socket = await connectSocket(await getClientToken("none"));
    expect(
      await socket.emitWithAck("subscribe", projectRoom(project.id))
    ).toMatchObject({ ok: false, error: { code: "forbidden" } });
  });

  it("refuses an unknown project and a malformed room", async () => {
    const socket = await connectSocket(await getClientToken("reader"));
    expect(
      await socket.emitWithAck("subscribe", projectRoom(randomUUID()))
    ).toMatchObject({ ok: false, error: { code: "not_found" } });
    expect(await socket.emitWithAck("subscribe", "org:anything")).toMatchObject(
      { ok: false, error: { code: "invalid_room" } }
    );
  });
});

describe("socket re-checks", () => {
  it("closes the socket once its token is revoked at Tereo", async () => {
    const token = await freshClientToken("reader");
    const socket = await connectSocket(token);
    const closed = new Promise((resolve) => socket.once("disconnect", resolve));

    await revokeToken("reader", token);

    await expect(
      Promise.race([closed.then(() => "closed"), sleep(10_000)])
    ).resolves.toBe("closed");
  });
});
