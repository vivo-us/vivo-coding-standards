import { defineConfig, devices } from "@playwright/test";
import { e2e } from "./src/config.js";

const ci = !!process.env.CI;

// The stack runs in Docker (docker-compose.yml here); the root's `npm run
// test:e2e` starts it, runs these and stops it.
export default defineConfig({
  testDir: "./src/tests",
  outputDir: "./test-results",
  fullyParallel: true,
  forbidOnly: ci,
  retries: ci ? 1 : 0,
  workers: ci ? 2 : 4,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: e2e.baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    // Tereo's first admin, the test users and their sign-ins, saved for the
    // specs. It is itself the sign-in test.
    {
      name: "setup",
      testMatch: /.*\.setup\.ts/,
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "chromium",
      testIgnore: /.*\.setup\.ts/,
      dependencies: ["setup"],
      use: {
        ...devices["Desktop Chrome"],
        storageState: e2e.statePath("archiver"),
      },
    },
  ],
});
