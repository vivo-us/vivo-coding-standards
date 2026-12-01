import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "src") },
    dedupe: ["react", "react-dom", "@tanstack/react-query"],
  },
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: ["./src/testing/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    // Their CSS imports and ESM-only builds need Vite's transform.
    server: {
      deps: { inline: [/@kosmeo-ui\//, /@tereo-io\//, /@testing-library\//] },
    },
    tags: [
      { name: "unit", description: "Runs in jsdom with no server" },
      { name: "projects", description: "Projects" },
      { name: "activity", description: "A project's activity" },
      { name: "realtime", description: "The socket and live updates" },
      {
        name: "platform",
        description: "Sign-in, the app shell, routing and shared code",
      },
    ],
    strictTags: true,
  },
});
