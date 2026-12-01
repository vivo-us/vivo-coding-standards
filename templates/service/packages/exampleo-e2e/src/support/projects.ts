import { expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";

/** A name no other spec or earlier run has used. */
export const uniqueName = (prefix: string) =>
  `${prefix} ${randomUUID().slice(0, 8)}`;

/** Creates a project through the UI and waits on its page; returns its id. */
export const createProject = async (
  page: Page,
  name: string,
  fields: { description?: string; homepageUrl?: string } = {}
): Promise<string> => {
  await page.goto("/projects");
  await page.getByRole("button", { name: "New project" }).click();
  const dialog = page.getByRole("dialog", { name: "New project" });
  await dialog.getByLabel("Name").fill(name);
  if (fields.description) {
    await dialog.getByLabel("Description").fill(fields.description);
  }
  if (fields.homepageUrl) {
    await dialog.getByLabel("Homepage").fill(fields.homepageUrl);
  }
  await dialog.getByRole("button", { name: "Create" }).click();
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
  return new URL(page.url()).pathname.split("/").pop()!;
};

export const editName = async (page: Page, name: string) => {
  await page.getByRole("button", { name: "Edit" }).click();
  const dialog = page.getByRole("dialog", { name: "Edit project" });
  await dialog.getByLabel("Name").fill(name);
  await dialog.getByRole("button", { name: "Save" }).click();
  return dialog;
};

/** A titled section of a page (kosmeo-ui's BorderedSection), by its heading. */
export const section = (page: Page, title: string) =>
  page
    .locator(".k-bordered-section")
    .filter({ has: page.getByRole("heading", { name: title, exact: true }) });
