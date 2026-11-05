import { test, expect, request as pwRequest } from "@playwright/test";
import { hash, argon2id } from "argon2";
import { randomUUID } from "node:crypto";
import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools";
import { withUserContext } from "../../src/server/db/tenant";

const baseURL = process.env.PERF_BASE_URL || "http://localhost:3100";
const password = "evt7 probe pass 7";
const user = { id: randomUUID(), email: `evt7-probe-${randomUUID()}@example.test` };
const rel = { ba: randomUUID(), lan: randomUUID() };

test.beforeAll(async () => {
  const db = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
  try {
    const passwordHash = await hash(password, { type: argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
    await db.request()
      .input("id", user.id).input("email", user.email).input("name", "EVT7 Probe").input("password", passwordHash)
      .query(`
        INSERT dbo.[user] (id,name,email,emailVerified,createdAt,updatedAt,account_status,app_role)
        VALUES (@id,@name,@email,1,SYSUTCDATETIME(),SYSUTCDATETIME(),'ACTIVE','USER');
        INSERT dbo.account (id,userId,accountId,providerId,password,createdAt,updatedAt)
        VALUES (NEWID(),@id,@id,'credential',@password,SYSUTCDATETIME(),SYSUTCDATETIME());
      `);
  } finally { await db.close(); }
  await withUserContext(user.id, async tx => {
    await tx.request().input("id", user.id).query("INSERT dbo.UserSettings (user_id) VALUES (@id)");
    await tx.request().input("userId", user.id).query(`
      INSERT dbo.UserEventTypeSeedState(user_id) VALUES(@userId);
      INSERT dbo.UserEventTypes(user_id,display_name,normalized_name,seed_code)
      VALUES (@userId,N'Sinh nhật',N'Sinh nhật','BIRTHDAY'),(@userId,N'Kỷ niệm',N'Kỷ niệm','ANNIVERSARY'),
        (@userId,N'Cuộc hẹn',N'Cuộc hẹn','MEETING'),(@userId,N'Ngày lễ',N'Ngày lễ','HOLIDAY'),(@userId,N'Khác',N'Khác','OTHER');
    `);
    for (const [id, name] of [[rel.ba, "Nguyễn Văn Ba"], [rel.lan, "Trần Thị Lan"]] as const) {
      await tx.request().input("id", sql.UniqueIdentifier, id).input("userId", user.id)
        .input("name", sql.NVarChar(255), name)
        .query("INSERT dbo.Relatives (relative_id,user_id,full_name,relationship_group) VALUES (@id,@userId,@name,N'Gia đình')");
    }
  });
});

async function signIn(page: any) {
  const ctx = await pwRequest.newContext({ baseURL });
  const res = await ctx.post("/api/auth/sign-in/email", { data: { email: user.email, password } });
  expect(res.status()).toBe(200);
  await page.context().addCookies((await ctx.storageState()).cookies);
  await ctx.dispose();
}

test("probe: Escape with dropdown open, no active option", async ({ page }) => {
  await signIn(page);
  await page.goto("/events");
  await page.getByRole("button", { name: /Thêm sự kiện/ }).first().click();
  await expect(page.locator(".event-drawer-surface")).toBeVisible();
  const combo = page.getByRole("combobox", { name: "Tìm người liên quan" });
  await combo.focus();
  await expect(page.locator("#event-relative-options")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.waitForTimeout(400);
  console.log("[probe] Escape(no active): drawer=", await page.locator(".event-drawer-surface").count(),
    "options=", await page.locator("#event-relative-options").count(), "url=", page.url());
});

test("probe2: Escape with active option", async ({ page }) => {
  await signIn(page);
  await page.goto("/events");
  await page.getByRole("button", { name: /Thêm sự kiện/ }).first().click();
  await expect(page.locator(".event-drawer-surface")).toBeVisible();
  const combo = page.getByRole("combobox", { name: "Tìm người liên quan" });
  await combo.focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(400);
  console.log("[probe2] Escape(active): drawer=", await page.locator(".event-drawer-surface").count(),
    "options=", await page.locator("#event-relative-options").count(), "url=", page.url());
});

test("probe3: drawer save settle -> filter state and new card", async ({ page }) => {
  await signIn(page);
  await page.goto("/events");
  await page.getByRole("button", { name: /Thêm sự kiện/ }).first().click();
  await expect(page.locator(".event-drawer-surface")).toBeVisible();
  const title = "Probe auto refresh " + Math.random().toString(36).slice(2, 7);
  await page.locator(".event-floating-field input").first().fill(title);
  const saved = page.waitForResponse(r => r.request().method() === "POST" && r.url().endsWith("/api/events"));
  await page.getByRole("button", { name: /Lưu sự kiện/ }).click();
  console.log("[probe3] POST", (await saved).status());
  await expect(page).toHaveURL(/\/events$/, { timeout: 15000 });
  for (const wait of [300, 1200, 2500]) {
    await page.waitForTimeout(wait);
    console.log(`[probe3] after +${wait}ms filter=`, await page.locator("#event-time-filter").inputValue(),
      "heading=", (await page.locator(".events-list-heading strong").innerText()).replace(/\s+/g, " "),
      "cards=", await page.locator("ul.occasion-list > li").count(),
      "matchTitle=", await page.locator("ul.occasion-list > li").filter({ hasText: title }).count(),
      "toast=", await page.locator(".events-toast").count());
  }
});

test("probe4: empty-title submit first, then save -> list state", async ({ page }) => {
  await signIn(page);
  await page.goto("/events");
  await page.getByRole("button", { name: /Thêm sự kiện/ }).first().click();
  await expect(page.locator(".event-drawer-surface")).toBeVisible();
  await page.getByRole("button", { name: /Lưu sự kiện/ }).click(); // empty title first
  await page.waitForTimeout(300);
  const title = "Probe empty-first " + Math.random().toString(36).slice(2, 7);
  await page.locator(".event-floating-field input").first().fill(title);
  const saved = page.waitForResponse(r => r.request().method() === "POST" && r.url().endsWith("/api/events"));
  await page.getByRole("button", { name: /Lưu sự kiện/ }).click();
  console.log("[probe4] POST", (await saved).status());
  await expect(page).toHaveURL(/\/events$/, { timeout: 15000 });
  for (const wait of [300, 1500]) {
    await page.waitForTimeout(wait);
    console.log(`[probe4] +${wait}ms filter=`, await page.locator("#event-time-filter").inputValue(),
      "cards=", await page.locator("ul.occasion-list > li").count(),
      "match=", await page.locator("ul.occasion-list > li").filter({ hasText: title }).count());
  }
});
