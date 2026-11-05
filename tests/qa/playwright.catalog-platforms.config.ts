import { defineConfig } from "@playwright/test";
import { loadEnvFile } from "node:process";
import { existsSync } from "node:fs";

if (existsSync(".env.local")) loadEnvFile(".env.local");

export default defineConfig({
  testDir: ".",
  testMatch: /catalog-platforms-provider\.spec\.ts/,
  workers: 1,
  timeout: 240_000,
  expect: { timeout: 15_000 },
  reporter: [["line"]],
  use: {
    baseURL: process.env.BASE_URL || "http://localhost:3000",
    timezoneId: "Asia/Ho_Chi_Minh",
    locale: "vi-VN",
    trace: "off",
    screenshot: "only-on-failure",
    video: "off",
  },
});
