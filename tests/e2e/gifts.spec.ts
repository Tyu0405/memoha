import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { hash, argon2id } from "argon2";
import sql from "mssql";
import { createCatalogPool, databaseConfig } from "../../src/server/db/pools";
import { withUserContext } from "../../src/server/db/tenant";
import { createRelative } from "../../src/features/relationships/repository";

const email = `gifts-e2e-${randomUUID()}@example.test`;
const userId = randomUUID();
const catalogItemId = randomUUID();
let relativeId = "";
let catalog: sql.ConnectionPool;
let affiliateUrl: string;

test.beforeAll(async () => {
  const auth = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
  catalog = await createCatalogPool().connect();
  try {
    const password = await hash("gift test 6", { type: argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
    await auth.request().input("id", userId).input("email", email).input("password", password).query(`
      DELETE dbo.rateLimit;
      INSERT dbo.[user] (id,name,email,emailVerified,createdAt,updatedAt,account_status,app_role)
      VALUES (@id,N'Quà kiểm thử',@email,1,SYSUTCDATETIME(),SYSUTCDATETIME(),'ACTIVE','USER');
      INSERT dbo.account (id,userId,accountId,providerId,password,createdAt,updatedAt)
      VALUES (NEWID(),@id,@id,'credential',@password,SYSUTCDATETIME(),SYSUTCDATETIME());
    `);
    await withUserContext(userId, async tx => {
      const relative = await createRelative(tx, userId, { fullName: "Lan E2E", relationshipGroup: "Bạn bè" });
      relativeId = relative.relativeId;
    });
    const host = (process.env.CATALOG_ALLOWED_HOSTS || "").split(",").map(value => value.trim()).find(Boolean);
    if (!host) throw new Error("CATALOG_ALLOWED_HOSTS is required for gifts e2e");
    affiliateUrl = `https://${host}/gift-e2e/${catalogItemId}`;
    await catalog.request().input("id", catalogItemId).input("affiliateUrl", affiliateUrl).query(`
      INSERT dbo.CatalogGifts(catalog_item_id,title,description,platform,affiliate_url,is_active)
      VALUES (@id,N'Bình giữ nhiệt thử nghiệm',N'Một món quà nhỏ.',N'SHOPEE',@affiliateUrl,1)
    `);
  } finally { await auth.close(); }
});

test.afterAll(async () => {
  if (!catalog) return;
  await catalog.request().input("id", catalogItemId).query("DELETE dbo.CatalogGifts WHERE catalog_item_id=@id");
  await catalog.close();
  await withUserContext(userId, async tx => {
    await tx.request().input("userId", userId).query("DELETE dbo.UserGifts WHERE user_id=@userId; DELETE dbo.ConsentRecords WHERE user_id=@userId; DELETE dbo.Relatives WHERE user_id=@userId; DELETE dbo.UserSettings WHERE user_id=@userId");
  });
  const auth = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
  try { await auth.request().input("id", userId).query("DELETE dbo.[user] WHERE id=@id"); }
  finally { await auth.close(); }
});

test("gift ideas respect private payload, save to plan, and redirect with no referrer", async ({ page }) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Mật khẩu", { exact: true }).fill("gift test 6");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page.getByRole("status")).toContainText("Đăng nhập thành công");

  await page.goto("/settings");
  const personalization = page.getByRole("checkbox", { name: "Cá nhân hóa gợi ý quà" });
  const affiliateEmail = page.getByRole("checkbox", { name: "Email về gợi ý quà" });
  await expect(personalization).not.toBeChecked();
  await personalization.click();
  await expect(page.getByRole("status")).toContainText("Đã bật");
  await expect(affiliateEmail).not.toBeChecked();
  await personalization.click();
  await expect(page.getByRole("status")).toContainText("Đã rút");

  const response = await page.request.get(`/api/relatives/${relativeId}/gift-recommendations`);
  expect(response.status()).toBe(200);
  const payload = await response.json();
  expect(payload.items.map((item: { title: string }) => item.title)).toContain("Bình giữ nhiệt thử nghiệm");
  expect(JSON.stringify(payload)).not.toContain(affiliateUrl);
  expect(JSON.stringify(payload)).not.toContain("affiliateUrl");

  await page.goto(`/gift-ideas?relativeId=${relativeId}`);
  await expect(page.locator(".gift-ideas-page")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Bình giữ nhiệt thử nghiệm" })).toBeVisible();
  expect((await page.getByRole("link", { name: "Liên kết tiếp thị" }).getAttribute("href"))?.toLowerCase()).toBe(`/go/${catalogItemId}`.toLowerCase());
  await expect(page.locator('input[type="number"], input[name*="price" i], input[name*="budget" i], [aria-label*="giá" i], [aria-label*="ngân sách" i]')).toHaveCount(0);
  await page.getByRole("button", { name: "Lưu ý tưởng" }).click();
  await expect(page.getByRole("status")).toContainText("Đã lưu");

  await page.goto("/gifts");
  await expect(page.locator(".gifts-page")).toBeVisible();
  await expect(page.locator('input[type="number"], input[name*="price" i], input[name*="budget" i], [aria-label*="giá" i], [aria-label*="ngân sách" i]')).toHaveCount(0);

  const redirect = await page.request.get(`/go/${catalogItemId}`, { maxRedirects: 0 });
  expect(redirect.status()).toBe(302);
  expect(redirect.headers()["location"]).toBe(affiliateUrl);
  expect(redirect.headers()["referrer-policy"]).toBe("no-referrer");
  expect(redirect.headers()["location"]).not.toContain(relativeId);
  const clicks = await catalog.request().input("id", catalogItemId).query("SELECT click_count FROM dbo.CatalogGifts WHERE catalog_item_id=@id");
  expect(Number(clicks.recordset[0].click_count)).toBe(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
