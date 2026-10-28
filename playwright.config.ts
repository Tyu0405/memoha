import { defineConfig } from "@playwright/test";
import { loadEnvFile } from "node:process";
import { existsSync } from "node:fs";

if (existsSync(".env.local")) loadEnvFile(".env.local");
export default defineConfig({
  testDir: "./tests/e2e",
  workers: 1,
  use: { baseURL: process.env.PERF_BASE_URL || "http://localhost:3000", trace: "off", ignoreHTTPSErrors: process.env.PERF_BASE_URL?.startsWith("https://localhost:") },
  ...(process.env.PERF_BASE_URL ? {} : { webServer: {
    command: "npm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: false,
    env: {
      BETTER_AUTH_URL: "http://localhost:3000",
      BETTER_AUTH_SECRET: "browser-test-only-secret-at-least-32-characters",
      SMTP_HOST: "127.0.0.1", SMTP_PORT: "1025", SMTP_FROM: "Memoha <no-reply@example.test>",
    },
  } }),
});
