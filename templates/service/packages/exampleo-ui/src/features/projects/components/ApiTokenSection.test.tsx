// @module-tag unit
// @module-tag projects
import { screen, waitFor, within } from "@testing-library/react";
import { answer, requests, signInAs } from "@/testing/tereo";
import userEvent from "@testing-library/user-event";
import { ApiTokenSection } from "./ApiTokenSection";
import { renderPage } from "@/testing/render";
import { describe, expect, it } from "vitest";
import { project } from "@/testing/fixtures";

describe("ApiTokenSection", () => {
  it("shows only whether a token is set, never the token", () => {
    signInAs(["exampleo.projects.read"]);
    renderPage(
      <ApiTokenSection
        project={project({ hasApiToken: true })}
        canWrite={false}
      />
    );
    expect(screen.getByText("Set")).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("sets a token, sent once and not shown again", async () => {
    signInAs(["exampleo.projects.write"]);
    const p = project();
    answer(() => ({ status: 200, data: { ...p, hasApiToken: true } }));
    renderPage(<ApiTokenSection project={p} canWrite />);
    expect(screen.getByText("Not set")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Set token" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.type(within(dialog).getByLabelText(/API token/), "s3cret");
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Save token" })
    );

    await waitFor(() => expect(requests).toHaveLength(1));
    expect(JSON.parse(requests[0].data as string)).toEqual({
      apiToken: "s3cret",
    });
    expect(screen.queryByDisplayValue("s3cret")).toBeNull();
  });

  it("clears a token after a confirmation", async () => {
    signInAs(["exampleo.projects.write"]);
    const p = project({ hasApiToken: true });
    answer(() => ({ status: 200, data: { ...p, hasApiToken: false } }));
    renderPage(<ApiTokenSection project={p} canWrite />);
    await userEvent.click(screen.getByRole("button", { name: "Clear token" }));
    await userEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", {
        name: "Clear token",
      })
    );
    await waitFor(() => expect(requests).toHaveLength(1));
    expect(JSON.parse(requests[0].data as string)).toEqual({ apiToken: null });
  });
});
