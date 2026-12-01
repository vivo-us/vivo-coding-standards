import { expect, type Browser, type Page } from "@playwright/test";
import { e2e, type E2eUser } from "../config.js";

/** Fills in Tereo's sign-in page, which a sign-in has redirected to, and waits to be sent back. */
export const signInAtTereo = async (
  page: Page,
  email: string,
  password: string
) => {
  await expect(page).toHaveURL(/\/login\?/);
  await page.getByLabel("Email").fill(email);
  await page
    .getByRole("textbox", { name: "Password", exact: true })
    .fill(password);
  await page.getByRole("button", { name: "Sign In" }).click();
};

/** Signs a test user in to Exampleo through the UI and Tereo, from a signed-out page. */
export const signInToExampleo = async (page: Page, user: E2eUser) => {
  const { email, password } = e2e.users[user];
  await page.goto("/");
  await expect(page).toHaveURL(/\/signed-out$/);
  await page.getByRole("button", { name: "Sign in" }).click();
  await signInAtTereo(page, email, password);
  await expect(page).toHaveURL(/\/projects$/);
};

/** A page of its own browser context, signed in as `user`, beside the test's own. */
export const pageAs = async (browser: Browser, user: E2eUser) => {
  const context = await browser.newContext({
    baseURL: e2e.baseURL,
    storageState: e2e.statePath(user),
  });
  return context.newPage();
};
