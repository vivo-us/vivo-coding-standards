import { expect, test } from "@playwright/test";
import { pageAs } from "../support/signIn.js";
import {
  createProject,
  editName,
  section,
  uniqueName,
} from "../support/projects.js";

test("create, edit, archive and restore a project, each in its activity", async ({
  page,
}) => {
  const name = uniqueName("Apollo");
  await createProject(page, name, { description: "To the moon" });
  await expect(page.getByText("To the moon")).toBeVisible();

  const renamed = `${name} II`;
  await editName(page, renamed);
  await expect(page.getByRole("heading", { name: renamed })).toBeVisible();

  await page.getByRole("button", { name: "Archive" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Archive" })
    .click();
  await expect(
    page.getByText("Archived", { exact: true }).first()
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit" })).toBeHidden();

  await page.getByRole("button", { name: "Restore" }).click();
  await expect(page.getByRole("button", { name: "Edit" })).toBeVisible();

  const activity = section(page, "Activity");
  for (const action of ["Created", "Updated", "Archived", "Restored"]) {
    await expect(activity.getByText(action, { exact: true })).toBeVisible();
  }
});

test("an archived project leaves the list until archived ones are shown", async ({
  page,
}) => {
  const name = uniqueName("Hidden");
  await createProject(page, name);
  await page.getByRole("button", { name: "Archive" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Archive" })
    .click();
  await expect(page.getByRole("button", { name: "Restore" })).toBeVisible();

  await page.goto("/projects");
  await expect(page.getByRole("heading", { name: "Projects" })).toBeVisible();
  await expect(page.getByRole("link", { name })).toBeHidden();
  await page.getByRole("button", { name: "Archived" }).click();
  await page.getByRole("checkbox", { name: "Show archived" }).check();
  await expect(page.getByRole("link", { name })).toBeVisible();
});

test("an edit of a project someone else changed is refused until reloaded", async ({
  page,
  browser,
}) => {
  const name = uniqueName("Stale");
  const projectId = await createProject(page, name);

  // Opened before the other change, so it holds the old ETag.
  await page.getByRole("button", { name: "Edit" }).click();
  const dialog = page.getByRole("dialog", { name: "Edit project" });

  const other = await pageAs(browser, "archiver");
  await other.goto(`/projects/${projectId}`);
  await editName(other, `${name} (theirs)`);
  await expect(
    other.getByRole("heading", { name: `${name} (theirs)` })
  ).toBeVisible();
  await other.context().close();

  await dialog.getByLabel("Name").fill(`${name} (mine)`);
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog.getByText("This project has changed")).toBeVisible();

  await dialog.getByRole("button", { name: "Reload" }).click();
  await expect(dialog.getByLabel("Name")).toHaveValue(`${name} (theirs)`);
  await dialog.getByLabel("Name").fill(`${name} (mine)`);
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(
    page.getByRole("heading", { name: `${name} (mine)` })
  ).toBeVisible();
});

test("the API token is set, replaced and cleared, and never shown", async ({
  page,
}) => {
  await createProject(page, uniqueName("Token"));
  const token = section(page, "API token");
  await expect(token.getByText("Not set")).toBeVisible();

  await page.getByRole("button", { name: "Set token" }).click();
  let dialog = page.getByRole("dialog", { name: "Set API token" });
  await dialog.getByLabel("API token").fill("first-secret-token");
  await dialog.getByRole("button", { name: "Save token" }).click();
  await expect(token.getByText("Set", { exact: true })).toBeVisible();
  await expect(page.getByText("first-secret-token")).toBeHidden();

  await page.getByRole("button", { name: "Replace token" }).click();
  dialog = page.getByRole("dialog", { name: "Replace API token" });
  await expect(dialog.getByLabel("API token")).toHaveValue("");
  await dialog.getByLabel("API token").fill("second-secret-token");
  await dialog.getByRole("button", { name: "Save token" }).click();
  await expect(dialog).toBeHidden();

  await page.getByRole("button", { name: "Clear token" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Clear token" })
    .click();
  await expect(token.getByText("Not set")).toBeVisible();
});

test("a homepage the server may not fetch is refused beside its field", async ({
  page,
}) => {
  await page.goto("/projects");
  await page.getByRole("button", { name: "Add new" }).click();
  const dialog = page.getByRole("dialog", { name: "New project" });
  await dialog.getByLabel("Name").fill(uniqueName("Private"));
  await dialog.getByLabel("Homepage").fill("http://127.0.0.1/admin");
  await dialog.getByRole("button", { name: "Create" }).click();
  await expect(dialog.getByRole("alert").first()).toBeVisible();
  await expect(dialog.getByLabel("Homepage")).toHaveAttribute(
    "aria-invalid",
    "true"
  );
});

test("a homepage is shown with its check status", async ({ page }) => {
  await createProject(page, uniqueName("Homepage"), {
    homepageUrl: "https://example.com",
  });
  await expect(
    page.getByRole("link", { name: "https://example.com" })
  ).toBeVisible();
  // The worker checks it soon after; offline CI may find it unreachable.
  await expect(
    page.getByText(/^(Not checked yet|Reachable|Unreachable|Blocked)$/)
  ).toBeVisible();
});
