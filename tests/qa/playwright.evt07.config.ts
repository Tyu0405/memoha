import { defineConfig } from "@playwright/test";
import { loadEnvFile } from "node:process";
import { existsSync } from "node:fs";

if (existsSync(".env.local")) loadEnvFile(".env.local");

/** Isolated config for EVT-07 diagnostic repro. Does not run the normal QA suite. */
export default defineConfig({
  testDir: ".",
  testMatch: /evt07-diag\.spec\.ts/,
  workers: 1,
  timeout: 120_000,
  expect: { timeout: 8_000 },
  reporter: [["line"]],
  use: {
    baseURL: process.env.PERF_BASE_URL || "http://localhost:3000",
    timezoneId: "Asia/Ho_Chi_Minh",
    locale: "vi-VN",
    trace: "off",
    screenshot: "off",
    video: "off",
  },
});
