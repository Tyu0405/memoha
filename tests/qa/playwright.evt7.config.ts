import { defineConfig } from "@playwright/test";
import { loadEnvFile } from "node:process";
import { existsSync } from "node:fs";

if (existsSync(".env.local")) loadEnvFile(".env.local");

/** QA runtime config for EVT-07 (26 AC). Expects an already running build via PERF_BASE_URL. */
export default defineConfig({
  testDir: ".",
  testMatch: /events-followup\.spec\.ts/,
  workers: 1,
  timeout: 120_000,
  expect: { timeout: 10_000 },
  reporter: [["line"]],
  use: {
    baseURL: process.env.PERF_BASE_URL || "http://localhost:3100",
    timezoneId: "Asia/Ho_Chi_Minh",
    locale: "vi-VN",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "off",
  },
});
