import { expect, test } from "@playwright/test";
import { pageAs } from "../support/signIn.js";
import {
  createProject,
  editName,
  section,
  uniqueName,
} from "../support/projects.js";

test("a change arrives in another browser without a reload", async ({
  page,
  browser,
}) => {
  const name = uniqueName("Live");
  const projectId = await createProject(page, name);

  const watcher = await pageAs(browser, "reader");
  await watcher.goto(`/projects/${projectId}`);
  await expect(watcher.getByRole("heading", { name })).toBeVisible();
  await expect(watcher.getByText("Live", { exact: true })).toBeVisible();

  await editName(page, `${name} updated`);
  await expect(
    watcher.getByRole("heading", { name: `${name} updated` })
  ).toBeVisible();
  await expect(
    section(watcher, "Activity").getByText("Updated", { exact: true })
  ).toBeVisible();

  // And a new project appears in a list already open.
  await watcher.goto("/projects");
  await expect(watcher.getByText("Live", { exact: true })).toBeVisible();
  const another = uniqueName("Live list");
  await createProject(page, another);
  await expect(watcher.getByRole("link", { name: another })).toBeVisible();
  await watcher.context().close();
});
