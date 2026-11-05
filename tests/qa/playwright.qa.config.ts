import { defineConfig } from "@playwright/test";
import { loadEnvFile } from "node:process";
import { existsSync } from "node:fs";

if (existsSync(".env.local")) loadEnvFile(".env.local");

export default defineConfig({
  testDir: ".",
  testMatch: /(home-(redesign|api)|relationship-groups|events-nav-gifts|events-ux-types)\.spec\.ts/,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 7_000 },
  reporter: [
    ["line"],
    ["json", { outputFile: "artifacts/home-redesign-report.json" }],
    ["html", { outputFile: "artifacts/home-redesign-report.html", open: "never" }],
  ],
    use: {
    baseURL: process.env.PERF_BASE_URL || "http://localhost:3000",
    timezoneId: "Asia/Ho_Chi_Minh",
    locale: "vi-VN",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  ...(process.env.PERF_BASE_URL ? {} : {
    webServer: {
      command: "npm run dev",
      url: "http://localhost:3000",
      reuseExistingServer: true,
      env: {
        BETTER_AUTH_URL: "http://localhost:3000",
        BETTER_AUTH_SECRET: "browser-test-only-secret-at-least-32-characters",
        SMTP_HOST: "127.0.0.1",
        SMTP_PORT: "1025",
        SMTP_FROM: "Memoha <no-reply@example.test>",
      },
    },
  }),
});
