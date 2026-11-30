import { defineConfig, devices } from "@playwright/test";
import { resolve } from "node:path";
import { APP_ENV, BASE_URL, E2E_PORT } from "./e2e/env";

const isCi = Boolean(process.env.CI);
const stubGithub = resolve(process.cwd(), "e2e/stub-github.cjs").replaceAll("\\", "/");

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.spec.ts",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  forbidOnly: isCi,
  retries: isCi ? 2 : 0,
  reporter: isCi ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `pnpm build && pnpm start -p ${E2E_PORT}`,
    url: `${BASE_URL}/robots.txt`,
    reuseExistingServer: false,
    timeout: 300_000,
    env: { ...APP_ENV, NODE_OPTIONS: `--require ${JSON.stringify(stubGithub)}` },
  },
});
