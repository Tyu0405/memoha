import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { hash, argon2id } from "argon2";
import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools";
import { withUserContext } from "../../src/server/db/tenant";
import { createRelative } from "../../src/features/relationships/repository";

const email = `export-e2e-${randomUUID()}@example.test`;
const userId = randomUUID();

test.beforeAll(async () => {
  const auth = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
  try {
    const password = await hash("export test 6", { type: argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
    await auth.request().input("id", userId).input("email", email).input("password", password).query(`
      DELETE dbo.rateLimit;
      INSERT dbo.[user] (id,name,email,emailVerified,createdAt,updatedAt,account_status,app_role)
      VALUES (@id,N'Xuất dữ liệu E2E',@email,1,SYSUTCDATETIME(),SYSUTCDATETIME(),'ACTIVE','USER');
      INSERT dbo.account (id,userId,accountId,providerId,password,createdAt,updatedAt)
      VALUES (NEWID(),@id,@id,'credential',@password,SYSUTCDATETIME(),SYSUTCDATETIME());
    `);
  } finally { await auth.close(); }
  await withUserContext(userId, async tx => {
    await createRelative(tx, userId, { fullName: "Tên riêng, có dấu", relationshipGroup: "Bạn bè" });
  });
});

test.afterAll(async () => {
  await withUserContext(userId, async tx => {
    await tx.request().input("userId", userId).query("DELETE dbo.Relatives WHERE user_id=@userId; DELETE dbo.ConsentRecords WHERE user_id=@userId; DELETE dbo.UserSettings WHERE user_id=@userId");
  });
  const auth = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
  try { await auth.request().input("id", userId).query("DELETE dbo.[user] WHERE id=@id"); }
  finally { await auth.close(); }
});

test("settings export downloads owner-only no-store JSON and a selected UTF-8 CSV table", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Mật khẩu", { exact: true }).fill("export test 6");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page.getByRole("status")).toContainText("Đăng nhập thành công");
  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "Tải dữ liệu của bạn" })).toBeVisible();

  const jsonResponse = await page.request.get("/api/account/export?format=json");
  expect(jsonResponse.status()).toBe(200);
  expect(jsonResponse.headers()["cache-control"]).toContain("no-store");
  expect(jsonResponse.headers()["content-disposition"]).toContain("memoha-export.json");
  const json = await jsonResponse.json();
  expect(json.profile.email).toBe(email);
  expect(json.relatives[0].full_name).toBe("Tên riêng, có dấu");

  await page.getByLabel("Bảng CSV").selectOption("relatives");
  const csvLink = page.getByRole("link", { name: "Tải CSV" });
  await expect(csvLink).toHaveAttribute("href", "/api/account/export?format=csv&table=relatives");
  const csv = await page.request.get("/api/account/export?format=csv&table=relatives");
  expect(csv.status()).toBe(200);
  expect(csv.headers()["content-type"]).toContain("text/csv");
  expect(csv.headers()["content-disposition"]).toContain("memoha-relatives.csv");
  expect(await csv.text()).toContain("Tên riêng, có dấu");
});

test("settings presents independent default-off choices, export and isolated deletion sections", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Mật khẩu", { exact: true }).fill("export test 6");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page.getByRole("status")).toContainText("Đăng nhập thành công");

  await page.goto("/settings");
  await expect(page.locator(".settings-page")).toBeVisible();
  const reminders = page.getByRole("checkbox", { name: "Nhắc lịch qua email" });
  const personalization = page.getByRole("checkbox", { name: "Cá nhân hóa gợi ý quà" });
  const affiliateEmail = page.getByRole("checkbox", { name: "Email về gợi ý quà" });

  await expect(reminders).not.toBeChecked();
  await expect(personalization).not.toBeChecked();
  await expect(affiliateEmail).not.toBeChecked();

  await reminders.click();
  await expect(page.getByRole("status")).toContainText("Đã bật");
  await expect(reminders).toBeChecked();
  await expect(personalization).not.toBeChecked();

  await reminders.click();
  await expect(page.getByRole("status")).toContainText("Đã rút");
  await expect(reminders).not.toBeChecked();

  await expect(page.locator(".settings-delete-section")).toBeVisible();
  await expect(page.locator(".settings-delete-section")).toContainText("Yêu cầu sẽ chặn quyền truy cập ngay");
});

test("settings only confirms deletion after the API reports DELETED", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Mật khẩu", { exact: true }).fill("export test 6");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page.getByRole("status")).toContainText("Đăng nhập thành công");
  await page.goto("/settings");
  page.once("dialog", dialog => dialog.accept());
  const response = page.waitForResponse(response => response.url().endsWith("/api/account/delete"));
  await page.getByRole("button", { name: "Yêu cầu xóa tài khoản" }).click();
  const deletion = await response;
  expect(deletion.status()).toBe(200);
  expect(await deletion.json()).toEqual({ status: "DELETED" });
  await expect(page.getByRole("status")).toContainText("Tài khoản và dữ liệu đang hoạt động đã được xóa.");
});
