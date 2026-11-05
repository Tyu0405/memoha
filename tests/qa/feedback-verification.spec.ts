import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { hash, argon2id } from "argon2";
import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools.ts";
import { withUserContext } from "../../src/server/db/tenant.ts";
import { createRelative } from "../../src/features/relationships/repository.ts";
import { createEvent } from "../../src/features/events/repository.ts";
import { seedEventTypesForTest } from "../db/seed-event-types.ts";

const email = "feedback-user@example.test";
const password = "feedback-pass-12345";
let userId = "";
let relId = "";

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  // 1. Ensure user in Auth DB
  const auth = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
  try {
    await auth.request().query("DELETE dbo.rateLimit");
    const existing = (await auth.request().input("e", email).query("SELECT id FROM dbo.[user] WHERE email=@e")).recordset[0];
    if (existing) {
      userId = existing.id;
    } else {
      userId = randomUUID();
      const passwordHash = await hash(password, { type: argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
      await auth.request().input("id", userId).input("e", email).input("p", passwordHash).query(`
        INSERT dbo.[user](id,name,email,emailVerified,createdAt,updatedAt,account_status,app_role)
        VALUES(@id,N'User Feedback',@e,1,SYSUTCDATETIME(),SYSUTCDATETIME(),'ACTIVE','USER');
        INSERT dbo.account(id,userId,accountId,providerId,password,createdAt,updatedAt)
        VALUES(NEWID(),@id,@id,'credential',@p,SYSUTCDATETIME(),SYSUTCDATETIME());
      `);
    }
  } finally {
    await auth.close();
  }

  // 2. Ensure seed event types, relative, and an event with participant in CRM DB
  const seeded = await withUserContext(userId, tx => tx.request().input("u", userId).query("SELECT COUNT(1) n FROM dbo.UserEventTypes WHERE user_id=@u"));
  if (!seeded.recordset[0].n) await seedEventTypesForTest(userId);

  await withUserContext(userId, async tx => {
    const existingRel = (await tx.request().input("u", userId).query("SELECT TOP 1 relative_id FROM dbo.Relatives WHERE user_id=@u")).recordset[0];
    if (existingRel) {
      relId = existingRel.relative_id;
    } else {
      const rel = await createRelative(tx, userId, { fullName: "Nguyễn Văn An", relationshipGroup: "Gia đình" });
      relId = rel.relativeId;
    }

    // Ensure clean test event with relative linked as participant
    await tx.request().input("u", userId).query("DELETE FROM dbo.SchedulesEvents WHERE user_id=@u");
    await createEvent(tx, userId, {
      title: "Sinh nhật tháng 11 của An",
      eventType: "BIRTHDAY",
      date: { recurrenceType: "ONE_TIME", solarDate: "2026-11-20" },
      participantRelativeIds: [relId],
    });
  });
});

test("Point 1, 2, 3: Events in month & edit/delete, Gift discovery catalog, Gift modal with thumbnail & auto occasion", async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });

  // --- LOGIN ---
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Mật khẩu", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await page.waitForURL(url => !url.pathname.startsWith("/login"), { timeout: 30_000 });

  // ==========================================
  // POINT 1: Trang /events (occursInMonth 3/11, Sửa, Xóa)
  // ==========================================
  await page.goto("/events");
  await expect(page.getByRole("heading", { name: /Sự kiện\/dịp lễ/i })).toBeVisible({ timeout: 15_000 });

  // Click "+ Thêm sự kiện" (button or link)
  await page.locator("button.event-create-link, a.event-create-link, button:has-text('Thêm sự kiện')").first().click();
  await expect(page.getByRole("heading", { name: /Tạo sự kiện mới/i })).toBeVisible({ timeout: 10_000 });

  // Fill form: title "Kỷ niệm ngày 3/11 đặc biệt"
  const eventTitle = "Kỷ niệm ngày 3/11 đặc biệt";
  await page.locator("label.event-floating-label input").first().fill(eventTitle);
  // Recurrence: Một lần duy nhất on 2026-11-03
  await page.locator("details.event-date-accordion select").first().selectOption("ONE_TIME");
  await page.locator("input[type=date]").fill("2026-11-03");

  // Click "Lưu sự kiện"
  await page.getByRole("button", { name: "Lưu sự kiện" }).click();
  await page.waitForURL(url => url.pathname.endsWith("/events"), { timeout: 15_000 });
  await page.waitForTimeout(1000);

  // Filter "Trong tháng này"
  const timeFilter = page.locator("#event-time-filter");
  await timeFilter.selectOption("MONTH");
  await expect(page.getByText("Sự kiện trong tháng")).toBeVisible({ timeout: 10_000 });

  // The event "Kỷ niệm ngày 3/11 đặc biệt" MUST be visible in "Trong tháng này"!
  const eventCard = page.locator("article").filter({ hasText: eventTitle }).first();
  await expect(eventCard).toBeVisible({ timeout: 10_000 });
  await page.screenshot({ path: "tests/qa/artifacts/fb-point1-events-in-month.png", fullPage: true });

  // Verify Sửa (Edit)
  await eventCard.getByRole("button", { name: /Sửa/i }).click();
  const editDialog = page.getByRole("dialog", { name: /Sửa sự kiện/i });
  await expect(editDialog).toBeVisible({ timeout: 10_000 });
  await page.screenshot({ path: "tests/qa/artifacts/fb-point1-events-edit-modal.png" });

  const updatedTitle = "Kỷ niệm 3/11 đã cập nhật";
  await editDialog.getByLabel(/Tên sự kiện/i).fill(updatedTitle);
  await editDialog.getByRole("button", { name: "Lưu thay đổi" }).click();
  await expect(page.getByText("Đã cập nhật sự kiện.")).toBeVisible({ timeout: 10_000 });

  // Check updated title in card
  const updatedCard = page.locator("article").filter({ hasText: updatedTitle }).first();
  await expect(updatedCard).toBeVisible({ timeout: 10_000 });
  await page.screenshot({ path: "tests/qa/artifacts/fb-point1-events-after-edit.png", fullPage: true });

  // Verify Xóa (Delete)
  await updatedCard.getByRole("button", { name: /Xóa/i }).click();
  const deleteDialog = page.getByRole("alertdialog", { name: /Xóa sự kiện\?/i });
  await expect(deleteDialog).toBeVisible({ timeout: 10_000 });
  await page.screenshot({ path: "tests/qa/artifacts/fb-point1-events-delete-dialog.png" });

  await deleteDialog.getByRole("button", { name: "Xác nhận xóa" }).click();
  await expect(page.getByText("Đã xóa sự kiện.")).toBeVisible({ timeout: 10_000 });
  await expect(page.locator("article").filter({ hasText: updatedTitle })).toHaveCount(0);

  // ==========================================
  // POINT 2 & 3: Trang /gifts (Khám phá thêm quà & Modal thêm quà)
  // ==========================================
  await page.goto("/gifts");
  await expect(page.getByRole("heading", { name: /Món quà là lời thương/i })).toBeVisible({ timeout: 15_000 });

  // POINT 2: Verify "Khám phá thêm quà"
  const discoverySection = page.getByRole("region", { name: "Khám phá thêm quà" });
  await expect(discoverySection).toBeVisible({ timeout: 15_000 });
  await expect(discoverySection.getByText("Khám phá thêm quà")).toBeVisible();
  await expect(discoverySection.getByText("Gợi ý nhanh từ kho quà tặng.")).toBeVisible();

  // Check catalog items rendered with image, title, platform, affiliate link
  const catalogCards = discoverySection.locator(".rounded-2xl.border");
  const count = await catalogCards.count();
  expect(count).toBeGreaterThanOrEqual(1);
  console.log("Discovery catalog items count:", count);

  // Verify affiliate link has target="_blank"
  const firstLink = discoverySection.getByRole("link", { name: "Xem" }).first();
  await expect(firstLink).toHaveAttribute("target", "_blank");
  await expect(firstLink).toHaveAttribute("rel", /noopener/);

  await page.screenshot({ path: "tests/qa/artifacts/fb-point2-gifts-discovery.png", fullPage: true });

  // POINT 3: Modal thêm quà (Search chọn sự kiện, Dịp tặng tự map, Thumbnail preview)
  await page.getByRole("button", { name: "Thêm ý tưởng quà" }).click();
  const giftDialog = page.getByRole("dialog", { name: "Thêm ý tưởng quà" });
  await expect(giftDialog).toBeVisible({ timeout: 10_000 });

  // 1. Verify NO manual "Dịp tặng" text input
  await expect(giftDialog.locator("input[placeholder*='dịp'], input[placeholder*='Dịp']")).toHaveCount(0);

  // Select relative if needed
  if (relId) {
    await giftDialog.locator("select").first().selectOption(relId);
  }

  // 2. Search & select event
  const eventSearchInput = giftDialog.getByPlaceholder("Tìm sự kiện…");
  await expect(eventSearchInput).toBeVisible();
  await eventSearchInput.fill("Sinh nhật");

  const eventSelect = giftDialog.locator("select").filter({ hasText: "Không gắn sự kiện" });
  await eventSelect.selectOption({ label: "Sinh nhật tháng 11 của An" });

  // Verify helper text: "Dịp tặng sẽ tự ghi theo sự kiện: Sinh nhật tháng 11 của An"
  await expect(giftDialog.getByText(/Dịp tặng sẽ tự ghi theo sự kiện:/)).toBeVisible();
  await expect(giftDialog.locator("span", { hasText: "Sinh nhật tháng 11 của An" })).toBeVisible();

  // 3. Thumbnail URL & preview
  const sampleThumb = "https://images.unsplash.com/photo-1513519245088-0e12902e5a38?w=400&q=80";
  const thumbInput = giftDialog.getByPlaceholder(/ảnh minh họa món quà/i);
  await expect(thumbInput).toBeVisible();
  await thumbInput.fill(sampleThumb);

  // Check preview image with alt="Xem trước ảnh quà"
  const previewImg = giftDialog.getByAltText("Xem trước ảnh quà");
  await expect(previewImg).toBeVisible({ timeout: 5000 });
  await expect(previewImg).toHaveAttribute("src", sampleThumb);

  // Fill remaining fields: Gift name
  await giftDialog.getByPlaceholder("Một chiếc khăn len, đĩa nhạc...").fill("Hộp quà Socola Valentine");
  await page.screenshot({ path: "tests/qa/artifacts/fb-point3-gifts-modal-preview.png" });

  // Click "Lưu ý tưởng"
  await giftDialog.getByRole("button", { name: "Lưu ý tưởng" }).click();
  await expect(page.getByText(/Đã lưu ý tưởng quà mới/i)).toBeVisible({ timeout: 15_000 });

  // Verify the gift card is visible in Wishlist
  const savedGiftCard = page.locator("div").filter({ hasText: "Hộp quà Socola Valentine" }).last();
  await expect(savedGiftCard).toBeVisible();
  await page.screenshot({ path: "tests/qa/artifacts/fb-point3-gifts-saved.png", fullPage: true });
});
