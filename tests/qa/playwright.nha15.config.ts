import { defineConfig } from "@playwright/test";
import { loadEnvFile } from "node:process";
import { existsSync } from "node:fs";

if (existsSync(".env.local")) loadEnvFile(".env.local");

export default defineConfig({
  testDir: ".",
  testMatch: /nha15-gifts-ui\.spec\.ts/,
  workers: 1,
  timeout: 240_000,
  expect: { timeout: 12_000 },
  reporter: [["line"]],
  use: {
    baseURL: "http://localhost:3900",
    timezoneId: "Asia/Ho_Chi_Minh",
    locale: "vi-VN",
    trace: "off",
    screenshot: "off",
    video: "off",
  },
});
