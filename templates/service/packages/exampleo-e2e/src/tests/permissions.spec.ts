import { createProject, uniqueName } from "../support/projects.js";
import { expect, test } from "@playwright/test";
import { pageAs } from "../support/signIn.js";

test("a reader sees projects but is offered no changes", async ({
  page,
  browser,
}) => {
  const name = uniqueName("Read only");
  const projectId = await createProject(page, name);

  const reader = await pageAs(browser, "reader");
  await reader.goto("/projects");
  await expect(reader.getByRole("link", { name })).toBeVisible();
  await expect(
    reader.getByRole("button", { name: "New project" })
  ).toBeHidden();

  await reader.goto(`/projects/${projectId}`);
  await expect(reader.getByRole("heading", { name })).toBeVisible();
  for (const action of ["Edit", "Archive", "Set token"]) {
    await expect(reader.getByRole("button", { name: action })).toBeHidden();
  }
  await reader.context().close();
});
