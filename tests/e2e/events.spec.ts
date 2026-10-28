import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { hash, argon2id } from "argon2";
import sql from "mssql";
import { createWorkerPool, databaseConfig } from "../../src/server/db/pools";
import { withUserContext } from "../../src/server/db/tenant";

const email = `events-e2e-${randomUUID()}@example.test`;
const userId = randomUUID();

test.beforeAll(async () => {
  const db = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
  try {
    const password = await hash("event test 6", { type: argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
    await db.request().input("id", userId).input("email", email).input("password", password).query(`
      DELETE dbo.rateLimit;
      INSERT dbo.[user] (id,name,email,emailVerified,createdAt,updatedAt,account_status,app_role)
      VALUES (@id,N'Sự kiện kiểm thử',@email,1,SYSUTCDATETIME(),SYSUTCDATETIME(),'ACTIVE','USER');
      INSERT dbo.account (id,userId,accountId,providerId,password,createdAt,updatedAt)
      VALUES (NEWID(),@id,@id,'credential',@password,SYSUTCDATETIME(),SYSUTCDATETIME());
    `);
    await withUserContext(userId, async tx => {
      await tx.request().input("userId", userId).query(`
        INSERT dbo.UserSettings (user_id,service_reminders_enabled) VALUES (@userId,0);
      `);
    });
  } finally { await db.close(); }
});

test.afterAll(async () => {
  await withUserContext(userId, async tx => {
    await tx.request().input("userId", userId).query(`
      DELETE dbo.SchedulesEvents WHERE user_id=@userId;
      DELETE dbo.Relatives WHERE user_id=@userId;
      DELETE dbo.UserSettings WHERE user_id=@userId;
    `);
  });
  const db = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
  try { await db.request().input("userId", userId).query("DELETE dbo.[user] WHERE id=@userId"); }
  finally { await db.close(); }
});

test("create a solar event, enable email reminders, and read statuses on mobile", async ({ page }) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Mật khẩu", { exact: true }).fill("event test 6");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page.getByRole("status")).toContainText("Đăng nhập thành công");

  await page.goto("/events/new");
  await expect(page.getByText(/Ngày 29 tháng 2 sẽ tự động chuyển sang 28\/2/)).toBeVisible();
  await page.getByLabel("Tên sự kiện *").fill("Sinh nhật kiểm thử E2E");
  await page.getByLabel("Ngày").fill("29");
  await page.getByLabel("Tháng").fill("2");
  await page.getByRole("button", { name: "Lưu dịp quan trọng" }).click();
  await expect(page.getByText("Sinh nhật kiểm thử E2E").first()).toBeVisible();
  await expect(page.getByText("29/2 chuyển sang 28/2")).toBeVisible();
  await expect(page.getByText("Nhắc qua email đang tắt")).toBeVisible();

  await page.route("**/api/timeline?**", async route => {
    const response = await route.fetch();
    const data = await response.json();
    data.items.push({ id: "future-note", relativeId: "future-person", relativeName: "Ghi chú tương lai", type: "CALL", source: "INTERACTION", occurredAtUtc: "2099-01-01T00:00:00Z", note: "Chưa phải ký ức" });
    await route.fulfill({ response, json: data });
  });
  await page.goto("/timeline");
  await expect(page.getByRole("heading", { name: "Chưa có tương tác nào được ghi nhận" })).toBeVisible();
  await expect(page.getByText("Chưa phải ký ức")).toHaveCount(0);
  await expect(page.getByText("Sinh nhật kiểm thử E2E")).toHaveCount(0);
  await page.unroute("**/api/timeline?**");
  await page.goto("/events");
  await page.getByRole("button", { name: "Bật nhắc qua email" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Đã bật nhắc qua email")).toBeVisible();
  await expect(page.getByText("3 mốc nhắc đang chờ")).toBeVisible();

  const worker = await createWorkerPool().connect();
  try {
    const eventId = await withUserContext(userId, async tx => (await tx.request()
      .input("userId", userId).input("title", "Sinh nhật kiểm thử E2E")
      .query<{ event_id: string }>("SELECT event_id FROM dbo.SchedulesEvents WHERE user_id=@userId AND title=@title")).recordset[0].event_id);
    const changed = await worker.request().input("userId", userId).input("eventId", eventId).query(`
      UPDATE TOP (1) dbo.ReminderDeliveries SET status='SENT', sent_at_utc=SYSUTCDATETIME()
      WHERE user_id=@userId AND event_id=@eventId
    `);
    expect(changed.rowsAffected[0]).toBe(1);
  } finally { await worker.close(); }
  await page.reload();
  await expect(page.getByText("1 email đã gửi")).toBeVisible();
  await page.route("**/api/events/*/complete", route => route.fulfill({ status: 500, json: { message: "test failure" } }));
  await page.getByRole("button", { name: "Đánh dấu đã diễn ra" }).click();
  await expect(page.getByRole("main", { name: "Sự kiện và Dịp quan trọng" }).getByRole("alert")).toHaveText("Chưa lưu được sự kiện. Bạn thử lại nhé.");
  await expect(page.getByRole("button", { name: "Đã lưu vào dòng thời gian" })).toHaveCount(0);
  await page.unroute("**/api/events/*/complete");
  await page.getByRole("button", { name: "Đánh dấu đã diễn ra" }).click();
  await expect(page.getByRole("button", { name: "Đã lưu vào dòng thời gian" })).toBeVisible();
  const timelineResponse = await page.request.get("/api/timeline?limit=15");
  const timeline = await timelineResponse.json();
  expect(timeline.items.map((item: { note: string }) => item.note)).toContain("Sinh nhật kiểm thử E2E");
  await page.goto("/timeline");
  await expect(page.getByRole("region", { name: "Danh sách tương tác" }).getByText("Sinh nhật kiểm thử E2E").last()).toBeVisible();
  await page.goto("/events");
  await page.getByRole("button", { name: "Tắt nhắc qua email" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Đã tắt nhắc qua email")).toBeVisible();
  await expect(page.getByText("2 mốc đã tạm dừng")).toBeVisible();

  const people = await Promise.all(["Lan E2E", "Nam E2E"].map(async fullName => {
    const response = await page.request.post("/api/relatives", { data: { fullName, relationshipGroup: "Bạn bè" } });
    expect(response.status()).toBe(201);
    return response.json();
  }));
  await page.goto("/events/new");
  await page.getByLabel("Tên sự kiện *").fill("Lễ hội âm lịch kiểm thử");
  await page.getByLabel("Hình thức lặp").selectOption("LUNAR_ANNUAL");
  await expect(page.getByText("Tháng chỉ có 29 ngày: ngày 30 chuyển sang ngày 29.")).toBeVisible();
  await expect(page.getByText("Năm không có tháng nhuận tương ứng: dùng tháng thường cùng số.")).toBeVisible();
  await page.getByLabel("Ngày âm").fill("15");
  await page.getByLabel("Tháng âm").fill("6");
  await page.getByLabel("Đây là tháng nhuận âm lịch").check();
  for (const person of people) {
    await page.getByRole("button", { name: `${person.fullName} (Bạn bè)` }).click();
    await expect(page.getByRole("button", { name: `${person.fullName} (Bạn bè)` })).toHaveAttribute("aria-pressed", "true");
  }
  await page.getByRole("button", { name: "Lưu dịp quan trọng" }).click();
  await expect(page.getByText("Lễ hội âm lịch kiểm thử")).toBeVisible();
  await expect(page.getByText("Hằng năm âm lịch (15/6 nhuận)")).toBeVisible();
  await expect(page.getByRole("link", { name: "Lan E2E" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Nam E2E" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
