// @module-tag unit
// @module-tag projects
import { answer, requests, signInAs, type MockAnswer } from "@/testing/tereo";
import { screen, waitFor, within } from "@testing-library/react";
import type { InternalAxiosRequestConfig } from "axios";
import userEvent from "@testing-library/user-event";
import { ProjectDetails } from "./ProjectDetails";
import { renderPage } from "@/testing/render";
import { describe, expect, it } from "vitest";
import { project } from "@/testing/fixtures";

const ARCHIVE = ["exampleo.projects.archive"];

const apollo = project({ name: "Apollo", description: "To the moon" });

const show = (
  handler: (req: InternalAxiosRequestConfig) => MockAnswer | undefined = () =>
    undefined
) => {
  answer(
    (req) =>
      handler(req) ?? {
        status: 200,
        data: apollo,
        headers: { etag: '"v1"' },
      }
  );
  return renderPage(<ProjectDetails projectId={apollo.id} />);
};

const openEdit = async () => {
  await userEvent.click(await screen.findByRole("button", { name: "Edit" }));
  return screen.findByRole("dialog");
};

describe("ProjectDetails", () => {
  it("shows the project", async () => {
    signInAs(["exampleo.projects.read"]);
    show();
    expect(
      await screen.findByRole("heading", { name: "Apollo" })
    ).toBeInTheDocument();
    expect(screen.getByText("To the moon")).toBeInTheDocument();
  });

  it("offers no changes to a reader", async () => {
    signInAs(["exampleo.projects.read"]);
    show();
    await screen.findByRole("heading", { name: "Apollo" });
    for (const name of ["Edit", "Archive", "Set token"]) {
      expect(screen.queryByRole("button", { name })).toBeNull();
    }
  });

  it("says when the project does not exist", async () => {
    signInAs(["exampleo.projects.read"]);
    show(() => ({ status: 404, data: { error: "not_found" } }));
    expect(
      await screen.findByRole("heading", { name: "Not found" })
    ).toBeInTheDocument();
  });

  it("shows the request id of an unexpected failure", async () => {
    signInAs(["exampleo.projects.read"]);
    show(() => ({
      status: 500,
      data: {
        error: "server_error",
        error_description: "Something went wrong",
        request_id: "req-500",
      },
    }));
    // One retry first, as for any failure but a 404.
    expect(
      await screen.findByText("req-500", {}, { timeout: 4000 })
    ).toBeInTheDocument();
  });

  it("saves an edit with the ETag it started from", async () => {
    signInAs(ARCHIVE);
    show((req) =>
      req.method === "patch"
        ? {
            status: 200,
            data: { ...apollo, name: "Apollo 11" },
            headers: { etag: '"v2"' },
          }
        : undefined
    );
    const dialog = await openEdit();
    const name = within(dialog).getByLabelText(/Name/);
    await userEvent.clear(name);
    await userEvent.type(name, "Apollo 11");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(
      await screen.findByRole("heading", { name: "Apollo 11" })
    ).toBeInTheDocument();
    const patch = requests.find((r) => r.method === "patch")!;
    expect(patch.headers["If-Match"]).toBe('"v1"');
    expect(JSON.parse(patch.data as string)).toMatchObject({
      name: "Apollo 11",
    });
  });

  it("says the project changed when the edit is stale, and reloads it", async () => {
    signInAs(ARCHIVE);
    let latest = { project: apollo, etag: '"v1"' };
    show((req) => {
      if (req.method === "patch") {
        return req.headers["If-Match"] === latest.etag
          ? { status: 200, data: latest.project, headers: { etag: '"v3"' } }
          : {
              status: 412,
              data: {
                error: "precondition_failed",
                error_description: "The project changed",
              },
            };
      }
      return {
        status: 200,
        data: latest.project,
        headers: { etag: latest.etag },
      };
    });
    const dialog = await openEdit();
    latest = {
      project: { ...apollo, name: "Renamed elsewhere" },
      etag: '"v2"',
    };
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));

    expect(
      await screen.findByText("This project has changed")
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();

    await userEvent.click(screen.getByRole("button", { name: "Reload" }));
    await waitFor(() =>
      expect(within(dialog).getByLabelText(/Name/)).toHaveValue(
        "Renamed elsewhere"
      )
    );
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(
        requests.filter((r) => r.method === "patch").at(-1)?.headers["If-Match"]
      ).toBe('"v2"')
    );
  });

  it("archives after a confirmation, and restores", async () => {
    signInAs(ARCHIVE);
    let archivedAt: string | null = null;
    show((req) => {
      if (req.url?.endsWith("/archive")) archivedAt = "2026-11-03T00:00:00Z";
      if (req.url?.endsWith("/restore")) archivedAt = null;
      return { status: 200, data: { ...apollo, archivedAt } };
    });
    await userEvent.click(
      await screen.findByRole("button", { name: "Archive" })
    );
    await userEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", {
        name: "Archive",
      })
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "Restore" })
    );
    expect(
      await screen.findByRole("button", { name: "Archive" })
    ).toBeVisible();
    expect(requests.map((r) => r.url)).toEqual(
      expect.arrayContaining([
        `/v1/projects/${apollo.id}/archive`,
        `/v1/projects/${apollo.id}/restore`,
      ])
    );
  });
});
