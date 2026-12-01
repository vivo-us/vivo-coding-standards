// @module-tag unit
// @module-tag projects
import { screen, waitFor, act, within } from "@testing-library/react";
import { answer, queryOf, requests, signInAs } from "@/testing/tereo";
import userEvent from "@testing-library/user-event";
import { page, project } from "@/testing/fixtures";
import { renderPage } from "@/testing/render";
import { describe, expect, it } from "vitest";
import { ProjectsList } from "./ProjectsList";
import { sockets } from "@/testing/socket";

const READ = ["exampleo.projects.read"];
const WRITE = ["exampleo.projects.write"];

describe("ProjectsList", () => {
  it("lists the projects, each a link to its page", async () => {
    signInAs(READ);
    const apollo = project({ name: "Apollo" });
    answer(() => ({ status: 200, data: page([apollo]) }));
    renderPage(<ProjectsList />);
    const link = await screen.findByRole("link", { name: "Apollo" });
    expect(link).toHaveAttribute("href", `/projects/${apollo.id}`);
  });

  it.each([
    ["a reader", READ, false],
    ["a writer", WRITE, true],
  ])("offers adding a project to %s: %s", async (_who, permissions, shown) => {
    signInAs(permissions);
    answer(() => ({ status: 200, data: page([]) }));
    renderPage(<ProjectsList />);
    await screen.findByText("No projects yet.");
    expect(!!screen.queryByRole("button", { name: "Add new" })).toBe(shown);
  });

  it("asks for archived projects too when they are shown", async () => {
    signInAs(READ);
    answer(() => ({ status: 200, data: page([]) }));
    renderPage(<ProjectsList />);
    await screen.findByText("No projects yet.");
    await userEvent.click(screen.getByRole("button", { name: "Archived" }));
    await userEvent.click(
      screen.getByRole("checkbox", { name: "Show archived" })
    );
    await waitFor(() =>
      expect(queryOf(requests.at(-1)!).get("includeArchived")).toBe("true")
    );
  });

  it("loads more with the next cursor", async () => {
    signInAs(READ);
    answer((req) =>
      queryOf(req).get("cursor") === "next"
        ? { status: 200, data: page([project({ name: "Second" })]) }
        : { status: 200, data: page([project({ name: "First" })], "next") }
    );
    renderPage(<ProjectsList />);
    await screen.findByText("First");
    await userEvent.click(
      screen.getByRole("button", { name: "Fetch Next Page" })
    );
    await screen.findByText("Second");
    expect(
      screen.getByRole("button", { name: "No More Pages" })
    ).toBeDisabled();
  });

  it("creates a project with an idempotency key and opens it", async () => {
    signInAs(WRITE);
    const created = project({ name: "Gemini" });
    answer((req) =>
      req.method === "post"
        ? { status: 201, data: created }
        : { status: 200, data: page([]) }
    );
    const { router } = renderPage(<ProjectsList />, { path: "/projects" });
    await userEvent.click(
      await screen.findByRole("button", { name: "Add new" })
    );
    await userEvent.type(
      within(screen.getByRole("dialog")).getByLabelText(/Name/),
      "Gemini"
    );
    await userEvent.click(screen.getByRole("button", { name: "Create" }));

    await waitFor(() =>
      expect(router.state.location.pathname).toBe(`/projects/${created.id}`)
    );
    const post = requests.find((r) => r.method === "post")!;
    expect(JSON.parse(post.data as string)).toEqual({
      name: "Gemini",
      description: null,
      homepageUrl: null,
    });
    expect(post.headers["Idempotency-Key"]).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("shows the server's message beside the field it is about", async () => {
    signInAs(WRITE);
    answer((req) =>
      req.method === "post"
        ? {
            status: 400,
            data: {
              error: "invalid_request",
              error_description: "Invalid request body",
              issues: [
                {
                  path: "homepageUrl",
                  message: "Must not be a private address",
                },
              ],
            },
          }
        : { status: 200, data: page([]) }
    );
    renderPage(<ProjectsList />);
    await userEvent.click(
      await screen.findByRole("button", { name: "Add new" })
    );
    await userEvent.type(
      within(screen.getByRole("dialog")).getByLabelText(/Name/),
      "Local"
    );
    await userEvent.click(screen.getByRole("button", { name: "Create" }));
    expect(
      await screen.findByText("Must not be a private address")
    ).toBeInTheDocument();
    expect(screen.getByText("Invalid request body")).toBeInTheDocument();
  });

  it("refetches when a project in the organization changes", async () => {
    signInAs(READ);
    let name = "Before";
    answer(() => ({ status: 200, data: page([project({ name })]) }));
    renderPage(<ProjectsList />);
    await screen.findByText("Before");
    name = "After";
    act(() => {
      sockets[0].serverConnect();
      sockets[0].fire("message", { type: "project.changed", id: "any" });
    });
    await screen.findByText("After");
  });
});
