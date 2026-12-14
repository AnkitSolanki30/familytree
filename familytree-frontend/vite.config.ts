/// <reference types="vitest" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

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
        manualChunks: {
          react: ["react", "react-dom", "react-router-dom"],
          state: ["redux", "react-redux", "redux-thunk", "@reduxjs/toolkit"],
          ui: ["react-bootstrap", "react-toastify", "classnames"],
          vendor: ["axios", "moment", "@sentry/react"],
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
