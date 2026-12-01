import { loadTestEnv, loadUnitTestEnv } from "./src/tests/setup/testEnv.js";
import { TAGS } from "./src/tests/setup/tags.js";
import { defineConfig } from "vitest/config";

const base = {
  globals: false,
  environment: "node" as const,
};

export default defineConfig({
  test: {
    tags: TAGS,
    strictTags: true,
    projects: [
      {
        test: {
          ...base,
          name: "unit",
          include: ["src/tests/**/*.unit.test.ts"],
          env: loadUnitTestEnv(),
        },
      },
      {
        test: {
          ...base,
          name: "int",
          include: ["src/tests/**/*.test.ts"],
          exclude: ["src/tests/**/*.unit.test.ts"],
          env: loadTestEnv(),
          testTimeout: 30_000,
          hookTimeout: 120_000,
          globalSetup: ["src/tests/setup/globalSetup.ts"],
          // One server and database for every file.
          fileParallelism: false,
        },
      },
    ],
  },
});
