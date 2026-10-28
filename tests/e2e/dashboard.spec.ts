import { expect, test } from "@playwright/test";
import { hash, argon2id } from "argon2";
import { randomUUID } from "node:crypto";
import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools";
import { withUserContext } from "../../src/server/db/tenant";

const account = { id: randomUUID(), email: `lcp-user-${randomUUID()}@example.test` };
const password = "dashboard lcp 6";

test.beforeAll(async () => {
  const config = databaseConfig(process.env.AUTH_DATABASE_URL!);
  if (!["localhost", "127.0.0.1"].includes(config.server)) throw new Error("Dashboard LCP E2E requires local SQL Server");
  const db = await new sql.ConnectionPool(config).connect();
  try {
    await db.request().query("DELETE dbo.rateLimit");
    const passwordHash = await hash(password, { type: argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
    await db.request().input("id", account.id).input("email", account.email).input("password", passwordHash).query(`
      INSERT dbo.[user] (id,name,email,emailVerified,createdAt,updatedAt,account_status,app_role)
      VALUES (@id,N'LCP test user',@email,1,SYSUTCDATETIME(),SYSUTCDATETIME(),'ACTIVE','USER');
      INSERT dbo.account (id,userId,accountId,providerId,password,createdAt,updatedAt)
      VALUES (NEWID(),@id,@id,'credential',@password,SYSUTCDATETIME(),SYSUTCDATETIME());
    `);
    await withUserContext(account.id, tx => tx.request().input("id", account.id).query("INSERT dbo.UserSettings (user_id) VALUES (@id)"));
  } finally { await db.close(); }
});

test.afterAll(async () => {
  const db = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
  try {
    await withUserContext(account.id, tx => tx.request().input("id", account.id).query("DELETE dbo.UserSettings WHERE user_id=@id"));
    await db.request().input("id", account.id).query("DELETE dbo.[session] WHERE userId=@id; DELETE dbo.account WHERE userId=@id; DELETE dbo.[user] WHERE id=@id;");
  } finally { await db.close(); }
});

test("dashboard mobile LCP p75 is at most 2.5 seconds over five navigations", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    const record = (entries: PerformanceEntryList) => {
      const latest = entries.at(-1);
      if (latest && document.documentElement) document.documentElement.dataset.lcpMs = String(Math.round(latest.startTime));
    };
    new PerformanceObserver(list => record(list.getEntries())).observe({ type: "largest-contentful-paint", buffered: true });
  });
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(account.email);
  await page.getByLabel("Mật khẩu", { exact: true }).fill(password);
  const loginResponse = page.waitForResponse(response => response.url().includes("/api/auth/sign-in/email"));
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  expect((await loginResponse).status()).toBe(200);
  await expect(page.getByRole("status")).toContainText("Đăng nhập thành công");

  const lcpSamples: number[] = [];
  for (let sample = 0; sample < 5; sample++) {
    await page.goto("/");
    await expect(page.locator("main h1").first()).toBeVisible();
    await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 800)));
    const value = await page.locator("html").getAttribute("data-lcp-ms");
    expect(value, "browser did not report a Largest Contentful Paint entry").not.toBeNull();
    lcpSamples.push(Number(value));
  }
  const sorted = [...lcpSamples].sort((a, b) => a - b);
  const p75Ms = sorted[Math.ceil(sorted.length * 0.75) - 1];
  test.info().annotations.push({ type: "LCP p75 (ms)", description: `${p75Ms}; samples=${lcpSamples.join(",")}; viewport=390x844; Chromium headless` });
  expect(p75Ms).toBeLessThanOrEqual(2500);
});

test("dashboard keeps section states honest and retries failed loads", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(account.email);
  await page.getByLabel("Mật khẩu", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.route("**/api/dashboard", route => route.fulfill({ status: 503, json: { message: "Unavailable" } }));
  await page.route("**/api/events", route => route.fulfill({ status: 503, json: { message: "Unavailable" } }));
  await page.goto("/");
  const quickNote = page.getByRole("region", { name: "Ghi chú nhanh (Quick Note)" });
  const events = page.getByRole("region", { name: "Những dịp sắp tới" });
  await expect(quickNote.getByRole("alert")).toContainText("Chưa tải được người thân");
  await expect(quickNote.getByText("Bạn chưa có hồ sơ người thân nào để ghi chú.")).toHaveCount(0);
  await expect(events.getByRole("alert")).toContainText("Chưa tải được sự kiện");
  await page.route("**/api/dashboard", route => route.fulfill({ json: { relatives: [], warmthSuggestions: [] } }));
  await page.route("**/api/events", route => route.fulfill({ json: { events: [] } }));
  await quickNote.getByRole("button", { name: "Thử lại" }).click();
  await events.getByRole("button", { name: "Thử lại" }).click();
  await expect(quickNote.getByRole("link", { name: "Thêm người thân" })).toBeVisible();
  await expect(events.getByRole("link", { name: "Tạo sự kiện đầu tiên" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Lời nhắc ấm áp" })).toContainText("Chưa có lời nhắc mới");
});

test("dashboard previews the next occurrences in date order", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(account.email);
  await page.getByLabel("Mật khẩu", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.clock.setFixedTime(new Date("2026-10-28T05:00:00Z"));
  const common = { userId: account.id, eventType: "OTHER", location: null, isActive: true, participants: [], createdAt: "2026-01-01", updatedAt: "2026-01-01" };
  await page.route("**/api/events", route => route.fulfill({ json: { events: [
    { ...common, eventId: "later", title: "Dịp năm sau", date: { recurrenceType: "ONE_TIME", solarDate: "2027-04-01" } },
    { ...common, eventId: "past", title: "Dịp đã qua", date: { recurrenceType: "ONE_TIME", solarDate: "2026-01-01" } },
    { ...common, eventId: "annual", title: "Sinh nhật hằng năm", date: { recurrenceType: "SOLAR_ANNUAL", solarMonth: 11, solarDay: 1 } },
  ] } }));
  await page.goto("/");
  const events = page.getByRole("region", { name: "Những dịp sắp tới" });
  await expect(events.getByRole("listitem")).toHaveCount(2);
  await expect(events.getByRole("listitem").first()).toContainText("Sinh nhật hằng năm");
  await expect(events.locator("time").first()).toHaveAttribute("datetime", "2026-11-01");
  await expect(events.getByText("Dịp đã qua")).toHaveCount(0);
});
