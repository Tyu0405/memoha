import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { hash, argon2id } from "argon2";
import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools";
import { withUserContext } from "../../src/server/db/tenant";
import { createRelative } from "../../src/features/relationships/repository";
import { recordInteraction } from "../../src/features/interactions/repository";

const email = `blur-e2e-${randomUUID()}@example.test`;
const userId = randomUUID();
let relativeId = "";
const name = "Bạn thân riêng tư";
const note = "Ghi chú cần được làm mờ";

test.beforeAll(async () => {
  const auth = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
  try {
    const password = await hash("blur test 6", { type: argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
    await auth.request().input("id", userId).input("email", email).input("password", password).query(`
      DELETE dbo.rateLimit;
      INSERT dbo.[user] (id,name,email,emailVerified,createdAt,updatedAt,account_status,app_role)
      VALUES (@id,N'Blur kiểm thử',@email,1,SYSUTCDATETIME(),SYSUTCDATETIME(),'ACTIVE','USER');
      INSERT dbo.account (id,userId,accountId,providerId,password,createdAt,updatedAt)
      VALUES (NEWID(),@id,@id,'credential',@password,SYSUTCDATETIME(),SYSUTCDATETIME());
    `);
  } finally { await auth.close(); }
  await withUserContext(userId, async tx => {
    relativeId = (await createRelative(tx, userId, { fullName: name, nickname: "Bí mật", relationshipGroup: "Bạn thân", privateNote: "Chỉ riêng mình biết" })).relativeId;
    await recordInteraction(tx, userId, { relativeId, type: "Tin nhắn", occurredAtUtc: new Date().toISOString(), note });
  });
});

test.afterAll(async () => {
  await withUserContext(userId, async tx => {
    await tx.request().input("userId", userId).query("DELETE dbo.InteractionNotes WHERE user_id=@userId; DELETE dbo.Relatives WHERE user_id=@userId; DELETE dbo.UserSettings WHERE user_id=@userId");
  });
  const auth = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
  try { await auth.request().input("id", userId).query("DELETE dbo.[user] WHERE id=@id"); }
  finally { await auth.close(); }
});

test("quick blur works by keyboard across pages and remains enabled after reload in this tab", async ({ page }) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Mật khẩu", { exact: true }).fill("blur test 6");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page.getByRole("status")).toContainText("Đăng nhập thành công");
  await page.goto("/");

  const blurButton = page.getByRole("button", { name: "Bật che thông tin riêng tư" });
  await expect(page.locator(".app-header .memoha-quick-blur-button")).toBeVisible();
  await expect(page.locator("#memoha-quick-blur-description")).toContainText("Chế độ này chỉ làm mờ giao diện");
  await blurButton.focus();
  await page.keyboard.press("Enter");
  const hiddenButton = page.getByRole("button", { name: "Tắt che thông tin riêng tư" });
  await expect(hiddenButton).toHaveAttribute("aria-pressed", "true");
  expect(await page.locator("#quick-relative").evaluate(element => getComputedStyle(element).filter)).toContain("blur");

  await page.goto(`/relationships/${relativeId}`);
  await expect(page.getByRole("heading", { level: 2, name: "Ghi chú riêng tư" })).toBeVisible();
  await expect(page.getByRole("heading", { name })).toBeVisible();
  expect(await page.getByRole("heading", { name }).locator(".memoha-sensitive").first().evaluate(element => getComputedStyle(element).filter)).toContain("blur");
  expect(await page.getByText("Chỉ riêng mình biết", { exact: true }).evaluate(element => getComputedStyle(element).filter)).toContain("blur");
  expect(await page.getByText("Bí mật", { exact: false }).last().evaluate(element => getComputedStyle(element).filter)).toContain("blur");
  await page.goto("/relationships");
  expect(await page.getByText(name, { exact: true }).evaluate(element => getComputedStyle(element).filter)).toContain("blur");
  expect((await page.request.post(`/api/relatives/${relativeId}/tags`, { data: { type: "TABOO", text: "Điều riêng cần tránh" } })).ok()).toBe(true);
  await page.goto("/events/new");
  await page.getByRole("button", { name: new RegExp(name) }).click();
  expect(await page.getByRole("button", { name: new RegExp(name) }).locator(".memoha-sensitive").evaluate(element => getComputedStyle(element).filter)).toContain("blur");
  expect(await page.getByRole("region", { name: /Lưu ý điều kiêng kỵ/ }).getByText("Điều riêng cần tránh", { exact: true }).evaluate(element => getComputedStyle(element).filter)).toContain("blur");
  await page.goto("/timeline");
  expect(await page.getByText(note).evaluate(element => getComputedStyle(element).filter)).toContain("blur");
  await page.reload();
  expect(await page.getByText(note).evaluate(element => getComputedStyle(element).filter)).toContain("blur");
  await page.getByRole("button", { name: "Tắt che thông tin riêng tư" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Bật che thông tin riêng tư" })).toHaveAttribute("aria-pressed", "false");
  expect(await page.getByText(note).evaluate(element => getComputedStyle(element).filter)).toBe("none");
});
