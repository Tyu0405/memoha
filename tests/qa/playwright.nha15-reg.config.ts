import { defineConfig } from "@playwright/test";
import { loadEnvFile } from "node:process";
import { existsSync } from "node:fs";

if (existsSync(".env.local")) loadEnvFile(".env.local");

export default defineConfig({
  testDir: ".",
  testMatch: /(events-nav-gifts|events-followup)\.spec\.ts/,
  workers: 1,
  timeout: 180_000,
  expect: { timeout: 10_000 },
  reporter: [["line"]],
  use: {
    baseURL: process.env.PERF_BASE_URL || "http://localhost:3900",
    timezoneId: "Asia/Ho_Chi_Minh",
    locale: "vi-VN",
    trace: "off",
    screenshot: "off",
    video: "off",
  },
});
