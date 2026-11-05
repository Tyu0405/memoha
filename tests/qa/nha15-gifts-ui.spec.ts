import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { hash, argon2id } from "argon2";
import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools.ts";
import { withUserContext } from "../../src/server/db/tenant.ts";
import { addTag } from "../../src/features/relationships/tags.ts";
import { createRelative } from "../../src/features/relationships/repository.ts";
import { createEvent } from "../../src/features/events/repository.ts";
import { createGiftItem, updateDelivery } from "../../src/features/gifts/canonical.ts";
import { seedEventTypesForTest } from "../db/seed-event-types.ts";

/**
 * QA NHA-15 focused UI spec — runs against the dev server (port 3800):
 * the production standalone build currently cannot boot (gift-deliveries slug conflict).
 * Fixtures are QA-only rows on the local test DB.
 */
const email = "nha15-ui@example.test";
const password = "nha15 ui pass 15";
let userA = "";
let relA1 = "";
let relA2 = "";

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  const auth = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
  try {
    await auth.request().query("DELETE dbo.rateLimit");
    const existing = (await auth.request().input("e", email).query("SELECT id FROM dbo.[user] WHERE email=@e")).recordset[0];
    if (existing) {
      userA = existing.id;
    } else {
      userA = randomUUID();
      const passwordHash = await hash(password, { type: argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
      await auth.request().input("id", userA).input("e", email).input("p", passwordHash).query(`
        INSERT dbo.[user](id,name,email,emailVerified,createdAt,updatedAt,account_status,app_role)
        VALUES(@id,N'NHA15 UI',@e,1,SYSUTCDATETIME(),SYSUTCDATETIME(),'ACTIVE','USER');
        INSERT dbo.account(id,userId,accountId,providerId,password,createdAt,updatedAt)
        VALUES(NEWID(),@id,@id,'credential',@p,SYSUTCDATETIME(),SYSUTCDATETIME());`);
    }
  } finally { await auth.close(); }

  const catalogId = randomUUID(), tabooId = randomUUID();
  const owner = await new sql.ConnectionPool(databaseConfig(process.env.MIGRATION_DATABASE_URL!)).connect();
  try {
    await owner.request().input("a", catalogId).input("b", tabooId).query(`
      IF NOT EXISTS (SELECT 1 FROM dbo.CatalogGifts WHERE title=N'Máy pha cà phê QA')
        INSERT dbo.CatalogGifts(catalog_item_id,title,description,platform,affiliate_url) VALUES(@a,N'Máy pha cà phê QA',N'Quà cho người thích cà phê',N'SHOPEE',N'https://shopee.vn/qa-cf');
      IF NOT EXISTS (SELECT 1 FROM dbo.CatalogGiftTags WHERE tag_text=N'Cà phê')
        INSERT dbo.CatalogGiftTags(catalog_item_id,tag_type,tag_text,normalized_tag) SELECT catalog_item_id,'LIKE',N'Cà phê',N'cà phê' FROM dbo.CatalogGifts WHERE title=N'Máy pha cà phê QA';
      IF NOT EXISTS (SELECT 1 FROM dbo.CatalogGiftGroups WHERE relationship_group=N'Gia đình' AND catalog_item_id IN (SELECT catalog_item_id FROM dbo.CatalogGifts WHERE title=N'Máy pha cà phê QA'))
        INSERT dbo.CatalogGiftGroups(catalog_item_id,relationship_group) SELECT catalog_item_id,N'Gia đình' FROM dbo.CatalogGifts WHERE title=N'Máy pha cà phê QA';
      IF NOT EXISTS (SELECT 1 FROM dbo.CatalogGifts WHERE title=N'Bó hoa cưới QA')
        INSERT dbo.CatalogGifts(catalog_item_id,title,platform,affiliate_url) VALUES(@b,N'Bó hoa cưới QA',N'SHOPEE',N'https://shopee.vn/qa-hoa');
      IF NOT EXISTS (SELECT 1 FROM dbo.CatalogGiftTags WHERE tag_text=N'Hoa cưới')
        INSERT dbo.CatalogGiftTags(catalog_item_id,tag_type,tag_text,normalized_tag) SELECT catalog_item_id,'TABOO',N'Hoa cưới',N'hoa cưới' FROM dbo.CatalogGifts WHERE title=N'Bó hoa cưới QA';`);
  } finally { await owner.close(); }

  const seeded = await withUserContext(userA, tx => tx.request().input("u", userA).query("SELECT COUNT(1) n FROM dbo.UserEventTypes WHERE user_id=@u"));
  if (!seeded.recordset[0].n) await seedEventTypesForTest(userA);
  await withUserContext(userA, async tx => {
    const findRel = async (name: string) => (await tx.request().input("u", userA).input("n", name).query("SELECT relative_id FROM dbo.Relatives WHERE user_id=@u AND full_name=@n")).recordset[0]?.relative_id;
    relA1 = (await findRel("Mẹ UI")) || (await createRelative(tx, userA, { fullName: "Mẹ UI", relationshipGroup: "Gia đình" })).relativeId;
    relA2 = (await findRel("Ba UI")) || (await createRelative(tx, userA, { fullName: "Ba UI", relationshipGroup: "Gia đình" })).relativeId;
    for (const [type, text] of [["LIKE", "Cà phê"], ["TABOO", "Hoa cưới"]] as const) {
      const existing = await tx.request().input("u", userA).input("r", relA1).input("t", text).query("SELECT 1 FROM dbo.RelativeTags WHERE user_id=@u AND relative_id=@r AND tag_text=@t");
      if (!existing.recordset.length) await addTag(tx, userA, relA1, type, text);
    }
    await tx.request().input("u", userA).query("IF NOT EXISTS (SELECT 1 FROM dbo.UserSettings WHERE user_id=@u) INSERT dbo.UserSettings(user_id) VALUES(@u); UPDATE dbo.UserSettings SET affiliate_personalization_enabled=1 WHERE user_id=@u");

    const gifted = await tx.request().input("u", userA).input("r", relA1).query("SELECT 1 FROM dbo.GiftDeliveries WHERE user_id=@u AND relative_id=@r AND status='GIFTED'");
    if (!gifted.recordset.length) {
      const gift = await createGiftItem(tx, userA, { giftName: "Cà phê Robusta Đắk Lắk", targetOccasion: "Sinh nhật", relativeIds: [relA1] });
      await updateDelivery(tx, userA, gift.deliveries[0].deliveryId, { status: "GIFTED", givenAt: "2025-05-05", reaction: "LOVED" });
    }
    const ideas = await tx.request().input("u", userA).query("SELECT COUNT(1) n FROM dbo.GiftItems WHERE user_id=@u AND gift_name_snapshot LIKE N'Ý tưởng QA %'");
    if (ideas.recordset[0].n < 12) {
      for (let index = 1; index <= 12; index += 1) {
        await createGiftItem(tx, userA, {
          giftName: `Ý tưởng QA ${String(index).padStart(2, "0")}`,
          notes: index === 1 ? "Ghi chú QA cho thẻ quà" : null,
          directProductUrl: index === 1 ? "https://shopee.vn/qa-1" : null,
          relativeIds: [relA1],
        });
      }
    }
    const past = await tx.request().input("u", userA).query("SELECT event_id FROM dbo.SchedulesEvents WHERE user_id=@u AND title=N'Sự kiện QA đã qua'");
    let eventId = past.recordset[0]?.event_id;
    if (!eventId) eventId = (await createEvent(tx, userA, { title: "Sự kiện QA đã qua", eventType: "ANNIVERSARY", date: { recurrenceType: "ONE_TIME", solarDate: "2025-09-09" }, participantRelativeIds: [relA1] })).eventId;
    const pending = await tx.request().input("u", userA).query("SELECT 1 FROM dbo.GiftItems WHERE user_id=@u AND gift_name_snapshot=N'Quà chờ trao QA'");
    if (!pending.recordset.length) await createGiftItem(tx, userA, { giftName: "Quà chờ trao QA", relativeIds: [relA1], eventIds: [eventId] });
  });
});

test.afterAll(async () => {
  if (!userA) return;
  await withUserContext(userA, async tx => {
    await tx.request().input("u", userA).query(`
      DELETE f FROM dbo.GiftFollowups f JOIN dbo.GiftDeliveries d ON d.user_id=f.user_id AND d.delivery_id=f.delivery_id JOIN dbo.GiftItems i ON i.user_id=d.user_id AND i.gift_id=d.gift_id WHERE i.user_id=@u AND (i.gift_name_snapshot LIKE N'Ý tưởng QA %' OR i.gift_name_snapshot=N'Quà chờ trao QA' OR i.gift_name_snapshot LIKE N'Quà UI %');
      DELETE l FROM dbo.GiftDeliveryEvents l JOIN dbo.GiftDeliveries d ON d.user_id=l.user_id AND d.delivery_id=l.delivery_id JOIN dbo.GiftItems i ON i.user_id=d.user_id AND i.gift_id=d.gift_id WHERE i.user_id=@u AND (i.gift_name_snapshot LIKE N'Ý tưởng QA %' OR i.gift_name_snapshot=N'Quà chờ trao QA' OR i.gift_name_snapshot LIKE N'Quà UI %');
      DELETE d FROM dbo.GiftDeliveries d JOIN dbo.GiftItems i ON i.user_id=d.user_id AND i.gift_id=d.gift_id WHERE i.user_id=@u AND (i.gift_name_snapshot LIKE N'Ý tưởng QA %' OR i.gift_name_snapshot=N'Quà chờ trao QA' OR i.gift_name_snapshot LIKE N'Quà UI %');
      DELETE dbo.GiftItems WHERE user_id=@u AND (gift_name_snapshot LIKE N'Ý tưởng QA %' OR gift_name_snapshot=N'Quà chờ trao QA' OR gift_name_snapshot LIKE N'Quà UI %');
      DELETE dbo.EventParticipants WHERE user_id=@u AND event_id IN (SELECT event_id FROM dbo.SchedulesEvents WHERE user_id=@u AND title=N'Sự kiện QA đã qua');
      DELETE dbo.SchedulesEvents WHERE user_id=@u AND title=N'Sự kiện QA đã qua';`);
  });
});

test("NHA-15 /gifts UI: filters, pagination, panel, duplicate warning, reaction dialog, archive, prompt, mobile", async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Mật khẩu", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await page.waitForURL(url => !url.pathname.startsWith("/login"), { timeout: 30_000 });
  await page.goto("/gifts");
  await expect(page.getByRole("heading", { name: /Món quà là lời thương/ })).toBeVisible({ timeout: 30_000 });

  // AC-01.1 tabs + filters
  await expect(page.getByRole("tab", { name: "Danh sách ý tưởng" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Trạng thái quà" })).toBeVisible();
  await expect(page.getByLabel("Người nhận")).toBeVisible();
  await expect(page.getByLabel("Tìm quà")).toBeVisible();
  await expect(page.getByLabel("Trạng thái")).toBeVisible();
  await expect(page.getByLabel(/Lịch sử quà đã lưu trữ/)).toBeVisible();

  // AC-01.7/01.8 pagination 10/page + boundary buttons
  const nav = page.getByRole("navigation", { name: "Phân trang ý tưởng quà" });
  await expect(nav).toBeVisible();
  await expect(nav.getByText("Trang 1/2")).toBeVisible();
  await expect(nav.getByRole("button", { name: "Trang trước" })).toBeDisabled();
  await nav.getByRole("button", { name: "Trang sau" }).click();
  await expect(nav.getByText("Trang 2/2")).toBeVisible();
  await expect(nav.getByRole("button", { name: "Trang sau" })).toBeDisabled();
  await page.getByLabel("Tìm quà").fill("Ý tưởng QA 01");
  await expect(nav).toHaveCount(0);
  await page.getByLabel("Tìm quà").fill("");
  await expect(nav.getByText("Trang 1/2")).toBeVisible();

  // AC-05.1 duplicate banner (long keyword) + spec example short keyword
  await page.getByRole("button", { name: "Thêm ý tưởng quà" }).click();
  const dialog = page.getByRole("dialog", { name: "Thêm ý tưởng quà" });
  await expect(dialog).toBeVisible();
  await dialog.locator("select").first().selectOption(relA1);
  await dialog.getByPlaceholder("Một chiếc khăn len, đĩa nhạc...").fill("Robusta mới");
  await expect(dialog.getByText(/Lưu ý: Món quà có thể bị trùng lặp/)).toBeVisible({ timeout: 10_000 });
  await dialog.getByPlaceholder("Một chiếc khăn len, đĩa nhạc...").fill("Cà phê");
  await page.waitForTimeout(1500);
  const shortKeywordWarning = await dialog.getByText(/Lưu ý: Món quà có thể bị trùng lặp/).isVisible().catch(() => false);
  expect.soft(shortKeywordWarning, "AC-05.1 spec example 'Cà phê' must show duplicate banner").toBeTruthy();

  // AC-02.1 preference panel
  await expect(dialog.getByRole("region", { name: "Sở thích người nhận" })).toBeVisible();
  await expect(dialog.getByText("Thích: Cà phê")).toBeVisible();
  await expect(dialog.getByText("Tránh: Hoa cưới")).toBeVisible();
  const panelText = await dialog.getByRole("region", { name: "Sở thích người nhận" }).innerText();
  expect.soft(/giới tính|tuổi/i.test(panelText), "AC-02.1 panel should show gender/age").toBeTruthy();
  await expect(dialog.getByRole("link", { name: "+ Thêm tag sở thích" })).toBeVisible();

  // AC-03.1/03.2 recommendations exclude TABOO
  await expect(dialog.getByRole("region", { name: "Gợi ý quà" })).toBeVisible({ timeout: 10_000 });
  await expect(dialog.getByText("Máy pha cà phê QA")).toBeVisible();
  await expect(dialog.getByText("Bó hoa cưới QA")).toHaveCount(0);

  // AC-01.4 inline URL validation
  await dialog.locator("input[type=url]").fill("shopee.vn/khong-co-scheme");
  await expect(dialog.getByText(/URL phải dùng http:\/\/ hoặc https:\/\//)).toBeVisible();

  // AC-01.2/01.3/01.5/01.6 create with URL + note + second recipient
  await dialog.getByPlaceholder("Một chiếc khăn len, đĩa nhạc...").fill("Quà UI nhiều người nhận");
  await dialog.locator("input[type=url]").fill("https://shopee.vn/qua-ui");
  await dialog.locator("textarea").last().fill("Ghi chú UI: màu be, mua 11/11");
  await dialog.getByRole("checkbox", { name: "Ba UI" }).check();
  await dialog.getByRole("button", { name: "Lưu ý tưởng" }).click();
  await expect(page.getByText("Đã lưu ý tưởng quà mới ✨")).toBeVisible({ timeout: 15_000 });
  await page.getByLabel("Tìm quà").fill("Quà UI nhiều người nhận");
  await expect(page.getByText("Ghi chú UI: màu be, mua 11/11").first()).toBeVisible();
  const link = page.getByRole("link", { name: "Mở liên kết sản phẩm" }).first();
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", /noopener/);
  await expect(link).toHaveAttribute("rel", /noreferrer/);
  await page.getByLabel("Tìm quà").fill("");

  // AC-04.1 move IDEA -> PREPARING from the ideas tab
  await page.getByRole("tab", { name: "Danh sách ý tưởng" }).click();
  await page.getByLabel("Tìm quà").fill("Quà UI nhiều người nhận");
  const ideaCard = page.locator("div").filter({ hasText: "Quà UI nhiều người nhận" }).last();
  await ideaCard.getByRole("button", { name: "Bắt đầu chuẩn bị" }).first().click();
  await page.getByLabel("Tìm quà").fill("");

  // AC-04.2 reaction dialog
  await page.getByRole("tab", { name: "Trạng thái quà" }).click();
  const pendingCard = page.locator("div").filter({ hasText: "Quà UI nhiều người nhận" }).last();
  await pendingCard.getByRole("button", { name: "Đánh dấu đã trao" }).first().click();
  const gifted = page.getByRole("dialog", { name: "Xác nhận đã tặng quà" });
  await expect(gifted).toBeVisible();
  await gifted.locator("input[type=date]").fill("2026-02-02");
  await gifted.locator("select").selectOption("LOVED");
  await gifted.locator("textarea").fill("Rất vui");
  await gifted.getByRole("button", { name: "Xác nhận đã tặng" }).click();
  await expect(page.getByText("Phản ứng: Rất thích").first()).toBeVisible({ timeout: 15_000 });

  // AC-04.4 archive + history filter
  page.on("dialog", listener => listener.accept());
  await page.getByRole("button", { name: "Lưu trữ quà" }).first().click();
  await expect(page.getByText("Đã lưu trữ quà.")).toBeVisible({ timeout: 15_000 });
  await page.getByLabel(/Lịch sử quà đã lưu trữ/).check();
  await expect(page.getByText("Đã lưu trữ").first()).toBeVisible();
  await page.getByLabel(/Lịch sử quà đã lưu trữ/).uncheck();

  // AC-06.4/06.5 soft prompt + snooze
  await page.goto("/gifts");
  const promptSection = page.getByRole("region", { name: "Nhắc quà sau sự kiện" });
  await expect(promptSection).toBeVisible({ timeout: 20_000 });
  await expect(promptSection.getByRole("button", { name: "Đã tặng quà" })).toBeVisible();
  await expect(promptSection.getByRole("button", { name: "Chưa tặng / Quà đến trễ" })).toBeVisible();
  await expect(promptSection.getByRole("button", { name: "Hủy / Gỡ liên kết" })).toBeVisible();
  await promptSection.getByRole("button", { name: "Chưa tặng / Quà đến trễ" }).first().click();
  await expect(page.getByRole("region", { name: "Nhắc quà sau sự kiện" })).toHaveCount(0, { timeout: 15_000 });
  await page.reload();
  await expect(page.getByRole("region", { name: "Nhắc quà sau sự kiện" })).toHaveCount(0, { timeout: 15_000 });

  // a11y basics
  await page.getByRole("button", { name: "Thêm ý tưởng quà" }).click();
  await expect(page.getByRole("dialog", { name: "Thêm ý tưởng quà" })).toHaveAttribute("aria-modal", "true");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Thêm ý tưởng quà" })).toHaveCount(0);

  // visuals
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.screenshot({ path: "tests/qa/artifacts/nha15-gifts-desktop.png", fullPage: true });
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/gifts");
  await expect(page.getByRole("heading", { name: /Món quà là lời thương/ })).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect.soft(overflow, `mobile horizontal overflow ${overflow}px`).toBeLessThanOrEqual(1);
  await page.screenshot({ path: "tests/qa/artifacts/nha15-gifts-mobile.png", fullPage: true });
  await page.getByRole("button", { name: "Thêm ý tưởng quà" }).click();
  await expect(page.getByRole("dialog", { name: "Thêm ý tưởng quà" })).toBeVisible();
  await page.screenshot({ path: "tests/qa/artifacts/nha15-gifts-mobile-modal.png", fullPage: true });
});
