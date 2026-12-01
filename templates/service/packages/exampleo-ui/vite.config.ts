import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, "");
  const exampleo = env.VITE_EXAMPLEO_URL || "http://localhost:4041";

  return {
    // The server serves the build at its root, around its reserved paths
    // (src/app/routes.test.tsx keeps the UI's routes clear of them).
    base: "/",
    resolve: {
      alias: { "@": path.resolve(import.meta.dirname, "src") },
      // One copy each: @kosmeo-ui/react and @tereo-io/react share the app's
      // React and its QueryClient context.
      dedupe: ["react", "react-dom", "@tanstack/react-query"],
    },
    build: {
      outDir: "dist",
      emptyOutDir: true,
      // One stylesheet: with per-chunk CSS, a component shared by lazy pages
      // can render unstyled until its chunk loads.
      cssCodeSplit: false,
      // React, react-query, the router and kosmeo-ui share the entry chunk;
      // each page is its own lazy chunk.
      chunkSizeWarningLimit: 800,
    },
    plugins: [react()],
    server: {
      // Tereo's dev login client lists this port's /callback.
      port: 4040,
      strictPort: true,
      // The built UI calls the server on its own origin; the dev server
      // forwards the same paths, so the code is the same in both.
      proxy: {
        "/v1": exampleo,
        "/ui-config.json": exampleo,
        "/ws": { target: exampleo, ws: true },
      },
    },
  };
});
