import { signInAtTereo } from "../support/signIn.js";
import { expect, test } from "@playwright/test";
import { e2e } from "../config.js";

test.use({ storageState: { cookies: [], origins: [] } });

test("a signed-out visitor signs in through Tereo and lands where they were going", async ({
  page,
}) => {
  await page.goto("/projects?from=bookmark");
  await expect(page).toHaveURL(/\/signed-out$/);
  await page.getByRole("button", { name: "Sign in" }).click();
  await signInAtTereo(
    page,
    e2e.users.archiver.email,
    e2e.users.archiver.password
  );
  await expect(page).toHaveURL(/\/projects\?from=bookmark$/);
  await expect(page.getByText("Live", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Account" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/signed-out/);
  await page.goto("/projects");
  await expect(page).toHaveURL(/\/signed-out$/);
});

test("a wrong password stays at Tereo", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Sign in" }).click();
  await signInAtTereo(page, e2e.users.archiver.email, "Not-the-Passw0rd!");
  await expect(page).toHaveURL(/\/login\?/);
});
