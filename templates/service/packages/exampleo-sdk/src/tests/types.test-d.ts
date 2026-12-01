import { describe, expectTypeOf, it } from "vitest";
import {
  projectRoom,
  type ClientToServerEvents,
  type ExampleoClient,
  type ExampleoEventType,
  type Page,
  type Project,
  type RealtimeMessage,
  type SubscribeAck,
} from "../index.js";

describe("public types", () => {
  it("returns typed projects", () => {
    expectTypeOf<
      ExampleoClient["projects"]["get"]
    >().returns.resolves.toEqualTypeOf<Project>();
    expectTypeOf<
      ExampleoClient["projects"]["list"]
    >().returns.resolves.toEqualTypeOf<Page<Project>>();
  });

  it("never exposes the API token", () => {
    expectTypeOf<Project>().not.toHaveProperty("apiToken");
    expectTypeOf<Project["hasApiToken"]>().toEqualTypeOf<boolean>();
  });

  it("names the event types and messages", () => {
    expectTypeOf<ExampleoEventType>().toEqualTypeOf<
      | "exampleo.project.created"
      | "exampleo.project.updated"
      | "exampleo.project.archived"
      | "exampleo.project.restored"
    >();
    expectTypeOf<RealtimeMessage>().toEqualTypeOf<{
      type: "project.changed";
      id: string;
    }>();
  });

  it("types the socket events", () => {
    expectTypeOf(projectRoom).returns.toEqualTypeOf<string>();
    expectTypeOf<Parameters<ClientToServerEvents["subscribe"]>[1]>()
      .parameter(0)
      .toEqualTypeOf<SubscribeAck>();
  });
});
