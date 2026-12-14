import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

const CHUNK_GROUPS: Record<string, string[]> = {
  react: ["react", "react-dom", "react-router", "react-router-dom", "scheduler"],
  state: ["redux", "react-redux", "redux-thunk", "@reduxjs/toolkit"],
  ui: ["react-bootstrap", "react-toastify", "classnames"],
  vendor: ["axios", "moment", "@sentry/react"],
};
const CHUNKS: Record<string, string> = Object.fromEntries(
  Object.entries(CHUNK_GROUPS).flatMap(([chunk, pkgs]) => pkgs.map((p) => [p, chunk])),
);

// In development the web app calls /api on its own origin; Vite forwards it to the API.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5175,
    strictPort: true,
    proxy: {
      "/api": { target: "http://localhost:4000", changeOrigin: true },
    },
  },
  build: {
    rollupOptions: {
      output: {
        // Long-lived vendor chunks cache well between releases.
        manualChunks(id: string) {
          if (!id.includes("node_modules")) return undefined;
          const pkg = id.split("node_modules/").pop()!.split("/").slice(0, id.includes("node_modules/@") ? 2 : 1).join("/");
          return CHUNKS[pkg];
        },
      },
    },
  },
  css: {
    preprocessorOptions: { scss: { api: "modern-compiler", quietDeps: true, silenceDeprecations: ["import", "global-builtin", "color-functions"] } },
  },
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: ["./test/setup.ts"],
    css: false,
  },
});
