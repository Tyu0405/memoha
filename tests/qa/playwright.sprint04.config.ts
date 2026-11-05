import { defineConfig } from "@playwright/test";
import { loadEnvFile } from "node:process";
import { existsSync } from "node:fs";

if (existsSync(".env.local")) loadEnvFile(".env.local");

const qaDatabase = "memoha_qa_sprint05_974ffb8ee3";
const databaseVariables = ["AUTH_DATABASE_URL", "CRM_DATABASE_URL", "WORKER_DATABASE_URL", "CATALOG_DATABASE_URL", "MIGRATION_DATABASE_URL"] as const;
const baseURL = process.env.QA_BASE_URL || process.env.BASE_URL || "http://localhost:3000";
if (baseURL !== "http://localhost:3000") throw new Error("Refused Sprint-04 QA: the only permitted endpoint is http://localhost:3000.");
process.env.BETTER_AUTH_URL = baseURL;

for (const name of databaseVariables) {
  const url = new URL(process.env[name] || "");
  const sourceDatabase = decodeURIComponent(url.pathname.slice(1));
  if (url.protocol !== "mssql:" || !["localhost", "127.0.0.1"].includes(url.hostname) || !url.username || !url.password || !["memoha", qaDatabase].includes(sourceDatabase)) {
    throw new Error(`Refused Sprint-04 QA: ${name} is not the expected local Memoha connection.`);
  }
  url.pathname = `/${qaDatabase}`;
  process.env[name] = url.toString();
}

export default defineConfig({
  testDir: ".",
  testMatch: /sprint04-admin-users-feedback\.spec\.ts/,
  workers: 1,
  timeout: 180_000,
  expect: { timeout: 15_000 },
  reporter: [["line"]],
  use: {
    baseURL,
    timezoneId: "Asia/Ho_Chi_Minh",
    locale: "vi-VN",
    trace: "off",
    screenshot: "only-on-failure",
    video: "off",
  },
});
