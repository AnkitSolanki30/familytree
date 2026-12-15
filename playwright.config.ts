import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end browser tests. Starts the API (against a separate e2e database), the web app and the admin console.
 * Local MongoDB must be running. Override with E2E_MONGO_URL.
 * First time on a machine: npx playwright install chromium
 */
const E2E_MONGO_URL = process.env.E2E_MONGO_URL || "mongodb://127.0.0.1:27017/familytree_e2e";

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 2 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  timeout: 60_000,
  use: {
    baseURL: "http://localhost:5175",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 }, channel: process.env.PW_CHANNEL || undefined },
    },
  ],
  webServer: [
    {
      command: "npm --prefix familytree-backend run start",
      url: "http://localhost:4000/api/health",
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: {
        NODE_ENV: "e2e",
        PORT: "4000",
        MONGO_URL: E2E_MONGO_URL,
        JWT_SECRET: "e2e-only-secret-not-for-production",
        EXPOSE_DEV_CODES: "true",
        // Every test signs in from this one computer; the 5-tries limit has its own API tests.
        ATTEMPT_LIMIT_MAX: "100000",
        EMAIL_PROVIDER: "console",
        SMS_PROVIDER: "console",
        CORS_ORIGINS: "http://localhost:5175,http://localhost:5176",
        // The super admin the tests use to approve access requests (also created in global-setup.ts).
        SUPER_ADMIN_EMAIL: "e2e.admin@example.com",
        SUPER_ADMIN_PASSWORD: "E2eAdmin2026",
      },
    },
    {
      command: "npm --prefix familytree-frontend run dev",
      url: "http://localhost:5175",
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      command: "npm --prefix familytree-admin run dev",
      url: "http://localhost:5176",
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
});
