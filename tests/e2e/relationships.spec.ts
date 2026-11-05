import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import sql from "mssql";
import { hash, argon2id } from "argon2";
import { databaseConfig } from "../../src/server/db/pools";
import { withUserContext } from "../../src/server/db/tenant";

const email = `rel-e2e-${randomUUID()}@example.test`;
let userId: string;

test.beforeAll(async () => {
  const config = databaseConfig(process.env.AUTH_DATABASE_URL!);
  const db = await new sql.ConnectionPool(config).connect();
  userId = randomUUID();
  const passwordHash = await hash("mật  6", { type: argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });

  try {
    // Reset rate limits for test runner
    await db.request().query("DELETE FROM dbo.rateLimit;");

    // Insert verified active user directly with credential account
    await db.request().query(`
      INSERT INTO dbo.[user] (id, name, email, emailVerified, createdAt, updatedAt, account_status, app_role)
      VALUES ('${userId}', N'Người Dùng Test', '${email}', 1, SYSUTCDATETIME(), SYSUTCDATETIME(), 'ACTIVE', 'USER');

      INSERT INTO dbo.account (id, userId, accountId, providerId, password, createdAt, updatedAt)
      VALUES ('${randomUUID()}', '${userId}', '${userId}', 'credential', '${passwordHash}', SYSUTCDATETIME(), SYSUTCDATETIME());
    `);

    // Ensure UserSettings exists
    await withUserContext(userId, async tx => {
      await tx.request().input("userId", userId).query(`
        IF NOT EXISTS (SELECT 1 FROM dbo.UserSettings WHERE user_id=@userId)
          INSERT INTO dbo.UserSettings (user_id) VALUES (@userId);

        IF NOT EXISTS (SELECT 1 FROM dbo.RelationshipGroups WHERE user_id=@userId)
        BEGIN
          INSERT INTO dbo.RelationshipGroups (group_id, user_id, name, system_code)
          VALUES
            (NEWID(), @userId, N'Gia đình', 'FAMILY'),
            (NEWID(), @userId, N'Người thương', 'ROMANTIC'),
            (NEWID(), @userId, N'Bạn thân', 'CLOSE_FRIEND'),
            (NEWID(), @userId, N'Bạn bè', 'ACQUAINTANCE');
        END;
      `);
    });
  } finally {
    await db.close();
  }
});

test.afterAll(async () => {
  try {
    await withUserContext(userId, async tx => {
      await tx.request().query(`
        DELETE FROM dbo.InteractionNotes WHERE user_id = '${userId}';
        DELETE FROM dbo.RelativeTags WHERE user_id = '${userId}';
        DELETE FROM dbo.Relatives WHERE user_id = '${userId}';
        DELETE FROM dbo.RelationshipGroups WHERE user_id = '${userId}';
        DELETE FROM dbo.UserSettings WHERE user_id = '${userId}';
      `);
    });
  } catch (err) {
    console.error("CRM cleanup error:", err);
  }

  const config = databaseConfig(process.env.AUTH_DATABASE_URL!);
  const db = await new sql.ConnectionPool(config).connect();
  try {
    await db.request().query(`
      DELETE FROM dbo.[session] WHERE userId = '${userId}';
      DELETE FROM dbo.account WHERE userId = '${userId}';
      DELETE FROM dbo.[user] WHERE id = '${userId}';
    `);
  } finally {
    await db.close();
  }
});

test("manage relatives, add tags and record Quick Note", async ({ page }) => {
  // 1. Log in via login form to obtain authentic Better Auth session
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Mật khẩu", { exact: true }).fill("mật  6");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page).toHaveURL(/\/home$/);

  // 2. Visit relationships page and add relative
  await page.goto("/relationships");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Những mối thân thương");
  await page.getByRole("button", { name: "+ Thêm người thân" }).click();

  await page.getByLabel("Tên gọi chính").fill("Trần Thị Mai");
  await page.getByLabel("Biệt danh thân mật").fill("Mai Mai");
  await page.getByLabel("Nhóm quan hệ").selectOption("Bạn thân");
  await page.getByLabel("Ghi chú riêng tư").fill("Bạn thời đại học");
  await page.getByRole("button", { name: "Lưu vào vườn quan hệ" }).click();

  await expect(page.getByRole("link", { name: "Trần Thị Mai" })).toBeVisible();

  const filters = page.getByRole("navigation", { name: "Bộ lọc nhóm" });
  await filters.getByRole("button", { name: "Gia đình", exact: true }).click();
  await expect(filters.getByRole("button", { name: "Gia đình", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("link", { name: "Trần Thị Mai" })).toHaveCount(0);
  await filters.getByRole("button", { name: "Bạn thân", exact: true }).click();
  await expect(page.getByRole("link", { name: "Trần Thị Mai" })).toBeVisible();

  // 3. Click into detail page
  await page.getByRole("link", { name: "Chi tiết →" }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Trần Thị Mai");

  // 4. Add LIKE tag
  await page.getByRole("combobox").selectOption("LIKE");
  await page.getByPlaceholder("Ví dụ: Trà sen, Dị ứng hải sản…").fill("Trà hoa cúc");
  await page.getByRole("button", { name: "+ Thêm thẻ" }).click();
  await expect(page.getByText("Trà hoa cúc")).toBeVisible();

  // 5. Add TABOO tag
  await page.getByRole("combobox").selectOption("TABOO");
  await page.getByPlaceholder("Ví dụ: Trà sen, Dị ứng hải sản…").fill("Dị ứng đậu phộng");
  await page.getByRole("button", { name: "+ Thêm thẻ" }).click();
  await expect(page.getByText("Dị ứng đậu phộng")).toBeVisible();

  await expect(page.getByRole("heading", { level: 2, name: "Ghi chú riêng tư" })).toBeVisible();
  const taboo = page.getByRole("region", { name: "Điều kiêng kỵ (TABOO)", exact: true });
  const likes = page.getByRole("region", { name: "Sở thích (LIKE)", exact: true });
  await expect(taboo).toContainText("Dị ứng đậu phộng");
  await expect(likes).toContainText("Trà hoa cúc");
  expect((await taboo.boundingBox())!.y).toBeLessThan((await likes.boundingBox())!.y);
  expect(await taboo.evaluate(element => getComputedStyle(element).backgroundColor)).not.toBe(await likes.evaluate(element => getComputedStyle(element).backgroundColor));
  await page.getByRole("button", { name: "Xóa thẻ Trà hoa cúc" }).focus();
  await page.keyboard.press("Enter");
  await expect(likes.getByText("Trà hoa cúc")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Xem ý tưởng quà →" })).toHaveAttribute("href", /\/gift-ideas\?relativeId=.+/);

  // 6. Dashboard Quick Note
  await page.goto("/home");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Chào buổi");
  await page.getByRole("textbox", { name: "Nội dung ghi nhớ" }).fill("Vừa nhắn tin rủ đi xem phim cuối tuần");
  await page.getByRole("button", { name: "Lưu ghi chú tương tác" }).click();
  await expect(page.getByRole("status")).toContainText("Đã lưu khoảnh khắc");

  // 7. Verify Timeline page shows the recorded Quick Note
  await page.goto("/timeline");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Dòng thời gian");
  await expect(page.getByRole("link", { name: "Trần Thị Mai" })).toBeVisible();
  await expect(page.getByText("Vừa nhắn tin rủ đi xem phim cuối tuần")).toBeVisible();
});

test("failed Quick Note save keeps text and does not announce success", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Mật khẩu", { exact: true }).fill("mật  6");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page).toHaveURL(/\/home$/);

  await page.request.post("/api/relatives", { data: { fullName: "Người nhận ghi chú", relationshipGroup: "Bạn thân" } });
  await page.goto("/home");
  const note = page.getByRole("textbox", { name: "Nội dung ghi nhớ" });
  await note.fill("Ghi nhớ chưa được lưu");
  let failRequest!: () => void;
  const responseReady = new Promise<void>(resolve => { failRequest = resolve; });
  await page.route("**/api/interactions", async route => {
    await responseReady;
    await route.fulfill({ status: 503, json: { message: "Chưa thể lưu, hãy thử lại." } });
  });
  await page.getByRole("button", { name: "Lưu ghi chú tương tác" }).click();
  await expect(page.getByRole("button", { name: "Đang lưu…" })).toBeDisabled();
  await expect(note).toBeDisabled();
  await expect(page.getByRole("status").filter({ hasText: "Đã lưu khoảnh khắc" })).toHaveCount(0);
  failRequest();
  await expect(page.getByRole("region", { name: "Ghi chú nhanh (Quick Note)" }).getByRole("alert")).toContainText("Chưa thể lưu, hãy thử lại.");
  await expect(note).toHaveValue("Ghi nhớ chưa được lưu");
  await expect(page.getByRole("status").filter({ hasText: "Đã lưu khoảnh khắc" })).toHaveCount(0);
  await expect(note).toHaveAccessibleDescription("Chưa thể lưu, hãy thử lại.");
  await expect(page.getByRole("button", { name: "Lưu ghi chú tương tác" })).toBeEnabled();
});


test("relationship groups and profile keep clear headings, tag priority and keyboard actions", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Mật khẩu", { exact: true }).fill("mật  6");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page).toHaveURL(/\/home$/);
  const created = await page.request.post("/api/relatives", { data: { fullName: "Hồ sơ bàn phím", relationshipGroup: "Gia đình", privateNote: "Nhớ gọi về nhà" } });
  const relative = await created.json();
  await page.request.post(`/api/relatives/${relative.relativeId}/tags`, { data: { type: "LIKE", text: "Trà sen" } });
  await page.request.post(`/api/relatives/${relative.relativeId}/tags`, { data: { type: "TABOO", text: "Hải sản" } });
  await page.goto("/relationships");
  const filters = page.getByRole("navigation", { name: "Bộ lọc nhóm" });
  await filters.getByRole("button", { name: "Gia đình", exact: true }).click();
  await expect(filters.getByRole("button", { name: "Gia đình", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("link", { name: "Hồ sơ bàn phím", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Trần Thị Mai" })).toHaveCount(0);
  await filters.getByRole("button", { name: "Bạn thân", exact: true }).click();
  await expect(page.getByRole("link", { name: "Hồ sơ bàn phím", exact: true })).toHaveCount(0);
  await page.goto(`/relationships/${relative.relativeId}`);
  await expect(page.getByRole("heading", { level: 1, name: "Hồ sơ bàn phím" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Ghi chú riêng tư" })).toBeVisible();
  const taboo = page.getByRole("region", { name: "Điều kiêng kỵ (TABOO)" });
  const likes = page.getByRole("region", { name: "Sở thích (LIKE)" });
  await expect(taboo).toContainText("Hải sản");
  await expect(likes).toContainText("Trà sen");
  expect(await taboo.evaluate((element, nextId) => !!(element.compareDocumentPosition(document.getElementById(nextId)!.parentElement!) & Node.DOCUMENT_POSITION_FOLLOWING), "like-heading")).toBe(true);
  expect(await taboo.evaluate(element => getComputedStyle(element).backgroundColor)).not.toBe(await likes.evaluate(element => getComputedStyle(element).backgroundColor));
  await page.getByRole("combobox", { name: "Loại thẻ" }).selectOption("LIKE");
  await page.getByRole("textbox", { name: "Nội dung thẻ" }).fill("Sách");
  const add = page.getByRole("button", { name: "+ Thêm thẻ" });
  await add.focus();
  await page.keyboard.press("Enter");
  await expect(likes).toContainText("Sách");
  const remove = likes.getByRole("button", { name: "Xóa thẻ Sách", exact: true });
  await remove.focus();
  await page.keyboard.press("Enter");
  await expect(likes.getByText("Sách", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Xem ý tưởng quà →" })).toHaveAttribute("href", `/gift-ideas?relativeId=${relative.relativeId}`);
  const deleteProfile = page.getByRole("button", { name: "Xóa hồ sơ" });
  await deleteProfile.focus();
  page.once("dialog", dialog => dialog.accept());
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/relationships$/);
});
