// @module-tag unit
// @module-tag activity
import { act, screen } from "@testing-library/react";
import { activity, page } from "@/testing/fixtures";
import { answer, signInAs } from "@/testing/tereo";
import { renderPage } from "@/testing/render";
import { describe, expect, it } from "vitest";
import { ActivityList } from "./ActivityList";
import { sockets } from "@/testing/socket";

const PROJECT_ID = "0193b000-0000-7000-8000-000000000001";
const OTHER_USER = "0193a000-0000-7000-8000-0000000000ff";

describe("ActivityList", () => {
  it("names the signed-in person as You and others by id", async () => {
    signInAs(["exampleo.projects.read"]);
    answer(() => ({
      status: 200,
      data: page([
        activity({ action: "updated", userId: OTHER_USER }),
        activity({ action: "created" }),
      ]),
    }));
    renderPage(<ActivityList projectId={PROJECT_ID} />);
    expect(await screen.findByText("You")).toBeInTheDocument();
    expect(screen.getByText(OTHER_USER)).toBeInTheDocument();
    expect(screen.getByText("Created")).toBeInTheDocument();
  });

  it("refetches when the project changes", async () => {
    signInAs(["exampleo.projects.read"]);
    let rows = [activity({ action: "created" })];
    answer(() => ({ status: 200, data: page(rows) }));
    renderPage(<ActivityList projectId={PROJECT_ID} />);
    await screen.findByText("Created");
    rows = [activity({ action: "archived" }), ...rows];
    act(() => {
      sockets[0].serverConnect();
      sockets[0].fire("message", { type: "project.changed", id: PROJECT_ID });
    });
    expect(await screen.findByText("Archived")).toBeInTheDocument();
  });
});
