import { signInAtTereo, signInToExampleo } from "../support/signIn.js";
import { completeSetup, TereoAdmin } from "../support/tereoAdmin.js";
import { expect, test as setup } from "@playwright/test";
import { e2e, type E2eUser } from "../config.js";

// Runs once, before the specs: Tereo's first admin (through its setup API,
// with SETUP_TOKEN), the test users in the default organization with their roles (through Tereo's admin
// API, as the admin signed in to Tereo's own UI), then each user's sign-in
// to Exampleo through the browser, saved for the specs.
setup(
  "the test users sign in to Exampleo through Tereo",
  async ({ browser, request }) => {
    await completeSetup(request);

    const tereo = await browser.newPage({ baseURL: e2e.tereoURL });
    await tereo.goto("/");
    await tereo.getByRole("button", { name: "Sign in to Tereo" }).click();
    await signInAtTereo(tereo, e2e.admin.email, e2e.admin.password);
    await tereo.waitForURL((url) => !/^\/(login|callback)/.test(url.pathname));
    const adminToken = await tereo.evaluate(() => {
      const key = Object.keys(localStorage).find((k) => k.endsWith("_tokens"));
      const tokens = key ? JSON.parse(localStorage.getItem(key) ?? "{}") : {};
      return (tokens as { access_token?: string }).access_token;
    });
    expect(adminToken, "the admin's token in Tereo's UI").toBeTruthy();
    await tereo.close();

    const admin = new TereoAdmin(request, adminToken!);
    for (const [name, user] of Object.entries(e2e.users)) {
      const userId = await admin.ensureUser(user);
      await admin.joinDefaultOrganization(userId);
      await admin.setRoles(userId, [await admin.roleId(user.role)]);

      const context = await browser.newContext({ baseURL: e2e.baseURL });
      const page = await context.newPage();
      await signInToExampleo(page, name as E2eUser);
      await expect(
        page.getByRole("heading", { name: "Projects" })
      ).toBeVisible();
      await context.storageState({ path: e2e.statePath(name) });
      await context.close();
    }
  }
);
