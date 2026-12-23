import { defineConfig, devices } from "@playwright/test";
import { BASE_URL, E2E_PORT } from "./tests/e2e/base-url";

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 30_000,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  // `github` annotates the run; `html` writes playwright-report/, which the CI upload step
  // expects on failure (macro-engine#262). The `github` reporter alone wrote nothing to disk.
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    viewport: { width: 1440, height: 900 },
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["iPhone 14"] } },
  ],
  // A run starts its own server and never reuses whatever already listens on the
  // port, which could be another checkout or another app. Set E2E_PORT to run
  // two copies side by side.
  webServer: {
    command: `npx next dev --port ${E2E_PORT}`,
    port: E2E_PORT,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
