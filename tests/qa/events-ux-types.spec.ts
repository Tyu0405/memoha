import {
  test,
  expect,
  type Page,
  type APIRequestContext,
  request as pwRequest,
} from "@playwright/test";
import { hash, argon2id } from "argon2";
import { randomUUID } from "node:crypto";
import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools";
import { withUserContext } from "../../src/server/db/tenant";

/**
 * QA runtime spec for EVT-06 (SPEC-EVENTS-UX-TYPES.md v1.2, 27 AC) — real SQL Server + real Next.js.
 * Fixture EVT6-QA is re-seeded per test. Secret values (MAIL_SENDER_ENCRYPTION_KEY) are never read/logged.
 */

const password = "evt6 qa pass 6";
const baseURL = process.env.PERF_BASE_URL || "http://localhost:3000";

const userA = { id: randomUUID(), email: `evt6-qa-a-${randomUUID()}@example.test` };
const userB = { id: randomUUID(), email: `evt6-qa-b-${randomUUID()}@example.test` };
const userAdmin = { id: randomUUID(), email: `evt6-qa-admin-${randomUUID()}@example.test` };

const REL = { ba: randomUUID(), minh: randomUUID(), bBinh: randomUUID() };
const EVT = { bday: randomUUID(), bEvent: randomUUID() };
const GIFT = { khan: randomUUID() };

function plusDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}
const D = { future: plusDays(20) };

async function clearRateLimit() {
  const db = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
  try {
    await db.request().query("DELETE dbo.rateLimit");
  } finally {
    await db.close();
  }
}

async function seedUser(user: { id: string; email: string }, name: string, role = "USER") {
  const db = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
  try {
    const passwordHash = await hash(password, { type: argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
    await db
      .request()
      .input("id", user.id)
      .input("email", user.email)
      .input("name", name)
      .input("role", role)
      .input("password", passwordHash)
      .query(`
        INSERT dbo.[user] (id,name,email,emailVerified,createdAt,updatedAt,account_status,app_role)
        VALUES (@id,@name,@email,1,SYSUTCDATETIME(),SYSUTCDATETIME(),'ACTIVE',@role);
        INSERT dbo.account (id,userId,accountId,providerId,password,createdAt,updatedAt)
        VALUES (NEWID(),@id,@id,'credential',@password,SYSUTCDATETIME(),SYSUTCDATETIME());
      `);
    await withUserContext(user.id, tx =>
      tx.request().input("id", user.id).query("INSERT dbo.UserSettings (user_id) VALUES (@id)")
    );
    await seedTypes(user.id);
  } finally {
    await db.close();
  }
}

async function seedTypes(userId: string) {
  await withUserContext(userId, tx => tx.request().input("userId", userId).query(`
    INSERT dbo.UserEventTypeSeedState(user_id) VALUES(@userId);
    INSERT dbo.UserEventTypes(user_id,display_name,normalized_name,seed_code)
    VALUES (@userId,N'Sinh nhật',N'Sinh nhật','BIRTHDAY'),
      (@userId,N'Kỷ niệm',N'Kỷ niệm','ANNIVERSARY'),
      (@userId,N'Cuộc hẹn',N'Cuộc hẹn','MEETING'),
      (@userId,N'Ngày lễ',N'Ngày lễ','HOLIDAY'),
      (@userId,N'Khác',N'Khác','OTHER');
  `));
}

async function wipeTenant(userId: string) {
  await withUserContext(userId, tx =>
    tx.request().input("userId", userId).query(`
      DELETE FROM dbo.ConsentRecords WHERE user_id = @userId;
      DELETE FROM dbo.EventCompletions WHERE user_id = @userId;
      DELETE FROM dbo.InteractionNotes WHERE user_id = @userId;
      DELETE FROM dbo.UserGifts WHERE user_id = @userId;
      DELETE FROM dbo.EventParticipants WHERE user_id = @userId;
      DELETE FROM dbo.SchedulesEvents WHERE user_id = @userId;
      DELETE FROM dbo.UserEventTypes WHERE user_id = @userId;
      DELETE FROM dbo.UserEventTypeSeedState WHERE user_id = @userId;
      DELETE FROM dbo.UserReminderOffsets WHERE user_id = @userId;
      DELETE FROM dbo.RelativeTags WHERE user_id = @userId;
      DELETE FROM dbo.Relatives WHERE user_id = @userId;
    `)
  );
}

async function insertRelative(userId: string, id: string, name: string, nickname: string | null) {
  await withUserContext(userId, tx =>
    tx
      .request()
      .input("id", sql.UniqueIdentifier, id)
      .input("userId", userId)
      .input("name", sql.NVarChar(255), name)
      .input("nick", sql.NVarChar(255), nickname)
      .query(`
        INSERT dbo.Relatives (relative_id,user_id,full_name,nickname,relationship_group)
        VALUES (@id,@userId,@name,@nick,N'Gia đình')
      `)
  );
}

async function insertEvent(
  userId: string,
  id: string,
  title: string,
  eventType: string,
  participantIds: string[],
  eventTypeId: string | null = null
) {
  await withUserContext(userId, async tx => {
    const resolvedTypeId = eventTypeId || (await tx.request().input("userId", userId).input("code", eventType)
      .query<{ event_type_id: string }>("SELECT event_type_id FROM dbo.UserEventTypes WHERE user_id=@userId AND seed_code=@code")).recordset[0]?.event_type_id;
    await tx
      .request()
      .input("id", sql.UniqueIdentifier, id)
      .input("userId", userId)
      .input("title", sql.NVarChar(255), title)
      .input("eventType", sql.NVarChar(64), eventType)
      .input("typeId", sql.UniqueIdentifier, resolvedTypeId || null)
      .input("solarDate", sql.Date, D.future)
      .query(`
        INSERT dbo.SchedulesEvents
          (event_id,user_id,title,event_type,event_type_id,recurrence_type,event_date_solar)
        VALUES (@id,@userId,@title,@eventType,@typeId,'ONE_TIME',@solarDate)
      `);
    for (const relativeId of participantIds) {
      await tx
        .request()
        .input("eventId", sql.UniqueIdentifier, id)
        .input("userId", userId)
        .input("relativeId", sql.UniqueIdentifier, relativeId)
        .query("INSERT dbo.EventParticipants (event_id,user_id,relative_id) VALUES (@eventId,@userId,@relativeId)");
    }
  });
}

async function insertGift(userId: string, id: string, relativeId: string, name: string, eventId: string) {
  await withUserContext(userId, tx =>
    tx
      .request()
      .input("id", sql.UniqueIdentifier, id)
      .input("userId", userId)
      .input("relativeId", sql.UniqueIdentifier, relativeId)
      .input("name", sql.NVarChar(255), name)
      .input("eventId", sql.UniqueIdentifier, eventId)
      .query(`
        INSERT dbo.UserGifts (gift_id,user_id,relative_id,gift_name_snapshot,gift_status,target_occasion,event_id)
        VALUES (@id,@userId,@relativeId,@name,'IDEA',N'Sinh nhật',@eventId)
      `)
  );
}

async function insertReminder(userId: string, eventId: string, offsets: number[]) {
  const entries = JSON.stringify(offsets.map(o => ({ offsetDays: o, dueAtUtc: `${D.future}T00:00:00.000Z` })));
  await withUserContext(userId, tx =>
    tx
      .request()
      .input("userId", userId)
      .input("eventId", sql.UniqueIdentifier, eventId)
      .input("occurrence", sql.Date, D.future)
      .input("entries", sql.NVarChar(sql.MAX), entries)
      .query(`
        EXEC dbo.SyncReminderDeliveriesV2
          @user_id=@userId, @event_id=@eventId, @occurrence_date=@occurrence, @entries=@entries
      `)
  );
}

async function resetA() {
  await wipeTenant(userA.id);
  await seedTypes(userA.id);
  await insertRelative(userA.id, REL.ba, "Ba", null);
  await insertRelative(userA.id, REL.minh, "Minh Anh", null);
  await insertEvent(userA.id, EVT.bday, "Sinh nhật Ba", "BIRTHDAY", [REL.ba]);
  await insertGift(userA.id, GIFT.khan, REL.ba, "Khăn len", EVT.bday);
  await insertReminder(userA.id, EVT.bday, [14, 7, 1]);
}

async function seedB() {
  await wipeTenant(userB.id);
  await seedTypes(userB.id);
  await insertRelative(userB.id, REL.bBinh, "Bình", null);
  await insertEvent(userB.id, EVT.bEvent, "Sinh nhật Bình", "BIRTHDAY", [REL.bBinh]);
}

async function sessionFor(user: { email: string }) {
  await clearRateLimit();
  const ctx = await pwRequest.newContext({ baseURL });
  try {
    const response = await ctx.post("/api/auth/sign-in/email", { data: { email: user.email, password } });
    expect(response.status(), `sign-in ${user.email}`).toBe(200);
    return (await ctx.storageState()).cookies;
  } finally {
    await ctx.dispose();
  }
}

let cookiesA: any[] = [];
let cookiesB: any[] = [];
let cookiesAdmin: any[] = [];

const cards = (page: Page) => page.locator("ul.occasion-list > li");
const mainNav = (page: Page) => page.getByRole("navigation", { name: "Điều hướng chính" });
const mobileDock = (page: Page) => page.getByRole("navigation", { name: "Điều hướng di động" });

async function signInA(request: APIRequestContext) {
  await clearRateLimit();
  const res = await request.post("/api/auth/sign-in/email", { data: { email: userA.email, password } });
  expect(res.status()).toBe(200);
}

test.beforeAll(async () => {
  await clearRateLimit();
  await seedUser(userA, "Hoàng Đỗ", "USER");
  await seedUser(userB, "Người B", "USER");
  await seedUser(userAdmin, "Quản trị", "CATALOG_ADMIN");
  await seedB();
  cookiesA = await sessionFor(userA);
  cookiesB = await sessionFor(userB);
  cookiesAdmin = await sessionFor(userAdmin);
});

test.afterAll(async () => {
  for (const user of [userA, userB, userAdmin]) {
    try {
      await wipeTenant(user.id);
      await withUserContext(user.id, tx =>
        tx.request().input("id", user.id).query("DELETE FROM dbo.UserSettings WHERE user_id = @id")
      );
    } catch (error) {
      console.error("EVT6 cleanup failed", user.id, error);
    }
    const db = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
    try {
      await db.request().input("id", user.id).query(`
        DELETE FROM dbo.[session] WHERE userId = @id;
        DELETE FROM dbo.account WHERE userId = @id;
        DELETE FROM dbo.[user] WHERE id = @id;
      `);
    } finally {
      await db.close();
    }
  }
});

test.beforeEach(async () => {
  await resetA();
  const db = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
  try {
    await db.request().input("id", userA.id).query("UPDATE dbo.[user] SET name=N'Hoàng Đỗ' WHERE id=@id");
  } finally {
    await db.close();
  }
});

/* ------------------------------- US-01 ------------------------------- */

test.describe("US-01 banner & settings toggle", () => {
  test.use({ viewport: { width: 1185, height: 900 } });

  test("AC-01.1 /events không còn banner nhắc email", async ({ page }) => {
    await page.context().addCookies(cookiesA);
    await page.goto("/events");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sự kiện/dịp lễ");
    await expect(page.locator(".event-reminders")).toHaveCount(0);
    await expect(page.getByText(/Nhắc qua email đang (bật|tắt)/)).toHaveCount(0);
    await expect(page.getByRole("button", { name: /nhắc qua email/ })).toHaveCount(0);
  });

  test("AC-01.2 /settings giữ toggle nhắc email và gọi API privacy", async ({ page }) => {
    await page.context().addCookies(cookiesA);
    let posted = 0;
    page.on("request", r => {
      if (r.url().endsWith("/api/settings/privacy") && r.method() === "POST") posted += 1;
    });
    await page.goto("/settings");
    const toggle = page.locator(".settings-toggle-row input[type=checkbox]").first();
    await expect(toggle).toBeVisible();
    await expect(toggle).toBeEnabled();
    const before = await toggle.isChecked();
    await toggle.click();
    await expect.poll(() => posted).toBe(1);
    await expect.poll(async () => toggle.isChecked()).toBe(!before);
    await expect(page.getByText(/Đã (bật|tắt) nhắc lịch\./)).toBeVisible();
  });
});

/* ------------------------------- US-02/03 ------------------------------- */

test.describe("US-02/03 card, motion", () => {
  test.use({ viewport: { width: 1185, height: 900 } });

  test("AC-02.1 card bo góc, hover -4px, shadow, transition 300ms", async ({ page }) => {
    await page.context().addCookies(cookiesA);
    await page.goto("/events");
    const card = page.locator(".event-card").first();
    await expect(card).toBeVisible();
    const radius = await card.evaluate(el => getComputedStyle(el).borderRadius);
    expect(parseFloat(radius)).toBeGreaterThanOrEqual(16);
    const duration = await card.evaluate(el => getComputedStyle(el).transitionDuration);
    expect(duration).toContain("0.3s");
    await card.hover();
    await page.waitForTimeout(450);
    const transform = await card.evaluate(el => getComputedStyle(el).transform);
    const shadow = await card.evaluate(el => getComputedStyle(el).boxShadow);
    const matrix = transform.match(/matrix\(([^)]+)\)/);
    const translateY = matrix ? Number(matrix[1].split(",")[5]) : 0;
    expect(translateY, `hover translateY (transform=${transform})`).toBeCloseTo(-4, 0);
    expect(shadow).not.toBe("none");
  });

  test("AC-02.2 click thật: link người thân, Gỡ gắn, Đánh dấu đã diễn ra", async ({ page }) => {
    await page.context().addCookies(cookiesA);
    await page.goto("/events");
    const card = cards(page).first();
    const href = await card.getByRole("link", { name: /Ba/ }).getAttribute("href");
    expect(href!.toLowerCase()).toBe(`/relationships/${REL.ba}`.toLowerCase());
    await card.getByRole("button", { name: "Gỡ gắn" }).click();
    await expect(card.getByText("Khăn len")).toHaveCount(0);
    const complete = card.getByRole("button", { name: "Đánh dấu đã diễn ra" });
    if (await complete.isEnabled()) {
      await complete.click();
      await expect(card.getByRole("button", { name: "Đã lưu vào dòng thời gian" })).toBeDisabled();
    }
  });

  test("AC-03.1 stagger khi đổi bộ lọc thời gian (card xuất hiện có animation)", async ({ page }) => {
    await page.context().addCookies(cookiesA);
    await page.goto("/events");
    await expect(cards(page)).toHaveCount(1);
    await page.getByLabel("Lọc thời gian").selectOption("30");
    const style = await cards(page).first().getAttribute("style");
    console.log("AC-03.1 style after filter:", style);
    const animated = await cards(page).first().evaluate(el => {
      const s = getComputedStyle(el);
      return { opacity: s.opacity, transform: s.transform, transition: s.transition };
    });
    console.log("AC-03.1 computed:", JSON.stringify(animated));
    expect(style !== null || animated.transform !== "none").toBe(true);
  });

  test("AC-03.2 prefers-reduced-motion: card tĩnh, hover không nhấc", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.context().addCookies(cookiesA);
    await page.goto("/events");
    const card = page.locator(".event-card").first();
    await expect(card).toBeVisible();
    const before = await card.boundingBox();
    await card.hover();
    await page.waitForTimeout(300);
    const after = await card.boundingBox();
    expect(Math.abs(after!.y - before!.y)).toBeLessThan(1);
    const transform = await card.evaluate(el => getComputedStyle(el).transform);
    expect(transform === "none" || transform === "matrix(1, 0, 0, 1, 0, 0)").toBe(true);
  });
});

/* ------------------------------- US-04 ------------------------------- */

test.describe("US-04 drawer", () => {
  test.use({ viewport: { width: 1185, height: 900 } });

  test("AC-04.1 nút thêm sự kiện phản hồi ngắn và mở drawer từ phải có backdrop blur", async ({ page }) => {
    await page.context().addCookies(cookiesA);
    await page.goto("/events");
    const button = page.getByRole("button", { name: /Thêm sự kiện/ });
    await button.click();
    const drawer = page.locator(".event-drawer-surface");
    await expect(drawer).toBeVisible({ timeout: 10000 });
    await expect(page.locator(".event-drawer-backdrop")).toBeVisible();
    const blur = await page.locator(".event-drawer-backdrop").evaluate(el => getComputedStyle(el).backdropFilter || getComputedStyle(el).getPropertyValue("backdrop-filter"));
    expect(blur).toContain("blur");
    await expect(page).toHaveURL(/\/events\/new$/);
  });

  test("AC-04.2 Escape đóng drawer và trả focus về nút mở", async ({ page }) => {
    await page.context().addCookies(cookiesA);
    await page.goto("/events");
    const button = page.getByRole("button", { name: /Thêm sự kiện/ });
    await button.click();
    await expect(page.locator(".event-drawer-surface")).toBeVisible({ timeout: 10000 });
    await page.keyboard.press("Escape");
    await expect(page.locator(".event-drawer-surface")).toHaveCount(0, { timeout: 10000 });
    await expect(page.getByRole("button", { name: /Thêm sự kiện/ })).toBeFocused();
    await button.click();
    await expect(page.locator(".event-drawer-surface")).toBeVisible({ timeout: 10000 });
    await page.getByRole("button", { name: "← Đóng" }).click();
    await expect(page.locator(".event-drawer-surface")).toHaveCount(0, { timeout: 10000 });
    await expect(button).toBeFocused();
    await button.click();
    await expect(page.locator(".event-drawer-surface")).toBeVisible({ timeout: 10000 });
    await page.locator(".event-drawer-backdrop").click({ position: { x: 4, y: 4 } });
    await expect(page.locator(".event-drawer-surface")).toHaveCount(0, { timeout: 10000 });
    await expect(button).toBeFocused();
  });

  test("AC-04.3 /events/new trực tiếp mở form đầy đủ, không lỗi", async ({ page }) => {
    await page.context().addCookies(cookiesA);
    const res = await page.goto("/events/new");
    expect(res?.status()).toBe(200);
    await expect(page.getByRole("heading", { name: /sự kiện/i }).first()).toBeVisible();
    await expect(page.locator(".event-floating-field input").first()).toBeVisible();
    await expect(page.getByRole("combobox", { name: "Tìm người liên quan" })).toBeVisible();
    await expect(page.locator("body")).not.toContainText("Application error");
  });

  test("EVT-07 lưu từ drawer cập nhật danh sách trước F5 và báo lỗi title rỗng", async ({ page }) => {
    await page.context().addCookies(cookiesA);
    await page.goto("/events");
    await page.getByRole("button", { name: /Thêm sự kiện/ }).click();
    await expect(page.locator(".event-drawer-surface")).toBeVisible();

    let posts = 0;
    page.on("request", request => {
      if (request.method() === "POST" && request.url().endsWith("/api/events")) posts += 1;
    });
    await page.getByRole("button", { name: /Lưu sự kiện/ }).click();
    await expect(page.getByRole("alert").first()).toContainText(/Vui lòng nhập tên sự kiện|Tiêu đề sự kiện không được để trống/);
    expect(posts).toBe(0);

    const title = `QA EVT07 ${randomUUID()}`;
    await page.locator(".event-floating-field input").first().fill(title);
    await expect(page.locator("#new-event-type")).toBeEnabled();
    const saved = page.waitForResponse(response => response.request().method() === "POST" && response.url().endsWith("/api/events"));
    await page.getByRole("button", { name: /Lưu sự kiện/ }).click();
    const response = await saved;
    expect(response.status(), await response.text()).toBe(201);
    const { eventId } = await response.json();
    const rows = await withUserContext(userA.id, tx => tx.request()
      .input("userId", userA.id).input("eventId", eventId)
      .query("SELECT title FROM dbo.SchedulesEvents WHERE user_id=@userId AND event_id=@eventId"));
    expect(rows.recordset.map(row => row.title)).toEqual([title]);

    await expect(page).toHaveURL(/\/events$/);
    await expect(page.getByLabel("Lọc thời gian")).toHaveValue("ALL");
    const card = cards(page).filter({ hasText: title });
    await expect(card).toHaveCount(1);
    await page.reload();
    // Sau F5 bộ lọc về mặc định MONTH (AC-01.3). Form mặc định SOLAR_ANNUAL 01/01 nên lần
    // xuất hiện kế tiếp không nằm trong tháng hiện tại -> phải chuyển "Tất cả thời gian" mới thấy.
    await expect(page.getByLabel("Lọc thời gian")).toHaveValue("MONTH");
    await page.getByLabel("Lọc thời gian").selectOption("ALL");
    await expect(cards(page).filter({ hasText: title })).toHaveCount(1);
  });
});

/* ------------------------------- US-05 ------------------------------- */

test.describe("US-05 floating label, accordion, tag", () => {
  test.use({ viewport: { width: 1185, height: 900 } });

  test("AC-05.1 floating label nổi khi focus", async ({ page }) => {
    await page.context().addCookies(cookiesA);
    await page.goto("/events/new");
    const input = page.locator(".event-floating-field input").first();
    const label = page.locator(".event-floating-label span").first();
    const before = await label.evaluate(el => getComputedStyle(el).transform + "|" + getComputedStyle(el).fontSize);
    await input.focus();
    await page.waitForTimeout(300);
    const after = await label.evaluate(el => getComputedStyle(el).transform + "|" + getComputedStyle(el).fontSize);
    console.log("AC-05.1 label before/after:", before, after);
    expect(after).not.toBe(before);
    const outline = await input.evaluate(el => getComputedStyle(el).outlineStyle + "|" + getComputedStyle(el).borderColor);
    expect(outline).not.toContain("none|");
  });

  test("AC-05.2 accordion ngày đổi theo kiểu lặp", async ({ page }) => {
    await page.context().addCookies(cookiesA);
    await page.goto("/events/new");
    const recurrence = page.locator("select").nth(1);
    await recurrence.selectOption("ONE_TIME");
    await expect(page.locator('input[type="date"]')).toBeVisible();
    await expect(page.locator('input[type="number"]')).toHaveCount(0);
    await recurrence.selectOption("LUNAR_ANNUAL");
    await expect(page.getByText(/Nhuận|nhuận/).first()).toBeVisible();
    await expect(page.locator('input[type="number"]')).toHaveCount(2);
  });

  test("AC-05.3 thẻ người liên quan đổi màu, scale và +/✓", async ({ page }) => {
    await page.context().addCookies(cookiesA);
    await page.goto("/events/new");
    const combo = page.getByRole("combobox", { name: "Tìm người liên quan" });
    await combo.fill("Ba");
    const option = page.locator("#event-relative-options li[role=option]").first();
    await expect(option).toBeVisible();
    await option.click();
    const chip = page.locator(".event-relative-chip").filter({ hasText: "Ba" }).first();
    await expect(chip).toBeVisible();
    await expect(chip.getByRole("button", { name: /Bỏ chọn/ })).toBeVisible();
    await chip.getByRole("button", { name: /Bỏ chọn/ }).click();
    await expect(page.locator(".event-relative-chip").filter({ hasText: "Ba" })).toHaveCount(0);
  });
});

/* ------------------------------- US-06 ------------------------------- */

test.describe("US-06 custom event types", () => {
  test.use({ viewport: { width: 1185, height: 900 } });

  async function openTypes(page: Page) {
    await page.context().addCookies(cookiesA);
    await page.goto("/events");
    await page.getByRole("button", { name: /Loại dịp lễ/ }).click();
    const dialog = page.getByRole("dialog", { name: /Loại dịp lễ/ });
    await expect(dialog).toBeVisible();
    return dialog;
  }

  test("EVT-07: năm loại ban đầu đều có nút sửa/xóa", async ({ page }) => {
    const dialog = await openTypes(page);
    for (const label of ["Sinh nhật", "Kỷ niệm", "Cuộc hẹn", "Ngày lễ", "Khác"]) {
      await expect(dialog.getByText(label, { exact: true })).toBeVisible();
    }
    await expect(dialog.getByRole("button", { name: /^Sửa Sinh nhật$/ })).toBeVisible();
    await expect(dialog.getByRole("button", { name: /^Xóa Sinh nhật$/ })).toBeVisible();
  });

  test("AC-06.2 thêm loại 'Thôi nôi' và có trong filter + form", async ({ page }) => {
    const dialog = await openTypes(page);
    await dialog.getByLabel("Thêm loại dịp mới").fill("Thôi nôi");
    await dialog.getByRole("button", { name: /Thêm loại/ }).click();
    await expect(dialog.getByRole("button", { name: "Sửa Thôi nôi" })).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Xóa Thôi nôi" })).toBeVisible();
    await dialog.getByRole("button", { name: "Đóng", exact: true }).click();
    await expect(page.getByLabel("Lọc loại dịp lễ").locator("option", { hasText: "Thôi nôi" })).toHaveCount(1);
  });

  test("AC-06.3 chặn trùng tên (case-insensitive) với loại mặc định và tùy chỉnh", async ({ page }) => {
    const dialog = await openTypes(page);
    await dialog.getByLabel("Thêm loại dịp mới").fill("Thôi nôi");
    await dialog.getByRole("button", { name: /Thêm loại/ }).click();
    await expect(dialog.getByRole("button", { name: "Sửa Thôi nôi" })).toBeVisible();
    for (const variant of ["thôi nôi", "SINH NHẬT"]) {
      await dialog.getByLabel("Thêm loại dịp mới").fill(variant);
      await dialog.getByRole("button", { name: /Thêm loại/ }).click();
      await expect(dialog.getByText("Tên loại dịp đã tồn tại. Vui lòng chọn tên khác.")).toBeVisible();
    }
    const res = await page.request.get("/api/event-types");
    const body = await res.json();
    expect(body.items.filter((t: any) => String(t.name).toLowerCase() === "thôi nôi")).toHaveLength(1);
  });

  test("AC-06.4 đổi tên loại đang dùng cập nhật nhãn sự kiện", async ({ page, request }) => {
    await signInA(request);
    const created = await request.post("/api/event-types", { data: { name: "Họp lớp" } });
    expect(created.status()).toBe(201);
    const type = await created.json();
    for (const title of ["Họp lớp 1", "Họp lớp 2"]) {
      const ev = await request.post("/api/events", {
        data: {
          title,
          eventTypeId: type.id,
          date: { recurrenceType: "ONE_TIME", solarDate: D.future },
          participantRelativeIds: [REL.ba],
        },
      });
      expect(ev.status(), await ev.text()).toBe(201);
    }
    await page.context().addCookies(cookiesA);
    await page.goto("/events");
    const renamed = await request.patch(`/api/event-types/${type.id}`, { data: { name: "Hội khóa niên khóa 2010" } });
    expect(renamed.status()).toBe(200);
    const events = await (await request.get("/api/events")).json();
    const e1 = events.events.find((e: any) => e.title === "Họp lớp 1");
    expect(e1.eventType).toBe("Hội khóa niên khóa 2010");
    expect(String(e1.eventTypeId).toLowerCase()).toBe(String(type.id).toLowerCase());
    await page.reload();
    await expect(page.getByLabel("Lọc loại dịp lễ").locator("option", { hasText: "Hội khóa niên khóa 2010" })).toHaveCount(1);
    const card = cards(page).filter({ hasText: "Họp lớp 1" });
    await expect(card).toHaveCount(1);
    await expect(card).toContainText("Hội khóa niên khóa 2010");
  });

  test("AC-06.5 chặn xóa loại đang dùng: API 409 + UI cảnh báo, event nguyên vẹn", async ({ page, request }) => {
    await signInA(request);
    const created = await request.post("/api/event-types", { data: { name: "Lễ tốt nghiệp" } });
    const type = await created.json();
    const ev = await request.post("/api/events", {
      data: {
        title: "Tốt nghiệp Đại học của em gái",
        eventTypeId: type.id,
        date: { recurrenceType: "ONE_TIME", solarDate: D.future },
        participantRelativeIds: [REL.minh],
      },
    });
    expect(ev.status()).toBe(201);
    const del = await request.delete(`/api/event-types/${type.id}`);
    expect(del.status()).toBe(409);
    const body = await del.json();
    expect(body.code).toBe("EVENT_TYPE_IN_USE");
    expect(body.usedEventsCount).toBe(1);
    const events = await (await request.get("/api/events")).json();
    const target = events.events.find((e: any) => e.title === "Tốt nghiệp Đại học của em gái");
    expect(String(target.eventTypeId).toLowerCase()).toBe(String(type.id).toLowerCase());
    expect(target.eventType).toBe("Lễ tốt nghiệp");

    await page.context().addCookies(cookiesA);
    await page.goto("/events");
    await page.getByRole("button", { name: /Loại dịp lễ/ }).click();
    const dialog = page.getByRole("dialog", { name: /Loại dịp lễ/ });
    await dialog.getByRole("button", { name: "Xóa Lễ tốt nghiệp" }).click();
    const alert = page.getByRole("alertdialog");
    await expect(alert).toContainText("Không thể xóa loại dịp đang sử dụng");
    await expect(alert).toContainText("Không thể xóa loại dịp 'Lễ tốt nghiệp' vì đang có 1 sự kiện sử dụng.");
    await expect(alert.getByRole("button", { name: "Xác nhận xóa" })).toHaveCount(0);
  });

  test("AC-06.6 xóa loại rỗng thành công, biến mất khỏi dropdown", async ({ page, request }) => {
    await signInA(request);
    const created = await request.post("/api/event-types", { data: { name: "Họp nhóm bạn cũ" } });
    const type = await created.json();
    const del = await request.delete(`/api/event-types/${type.id}`);
    expect(del.status()).toBe(204);
    const list = await (await request.get("/api/event-types")).json();
    expect(list.items.some((t: any) => t.id === type.id)).toBe(false);
    await page.context().addCookies(cookiesA);
    await page.goto("/events");
    await expect(page.getByLabel("Lọc loại dịp lễ").locator("option", { hasText: "Họp nhóm bạn cũ" })).toHaveCount(0);
  });

  test("AC-06.7 tenant isolation loại dịp", async ({ page, request }) => {
    await signInA(request);
    await request.post("/api/event-types", { data: { name: "Ngày giỗ họ Nguyễn" } });
    const listA = await (await request.get("/api/event-types")).json();
    const customA = listA.items.find((t: any) => t.name === "Ngày giỗ họ Nguyễn");
    await page.context().addCookies(cookiesB);
    await page.goto("/events");
    await page.getByRole("button", { name: /Loại dịp lễ/ }).click();
    const dialog = page.getByRole("dialog", { name: /Loại dịp lễ/ });
    await expect(dialog.getByText("Ngày giỗ họ Nguyễn")).toHaveCount(0);
    const ctxB = await pwRequest.newContext({ baseURL });
    try {
      await clearRateLimit();
      await ctxB.post("/api/auth/sign-in/email", { data: { email: userB.email, password } });
      const listB = await (await ctxB.get("/api/event-types")).json();
      expect(listB.items.some((t: any) => String(t.id).toLowerCase() === String(customA.id).toLowerCase())).toBe(false);
      const patch = await ctxB.patch(`/api/event-types/${customA.id}`, { data: { name: "Chiếm" } });
      expect(patch.status()).toBe(404);
    } finally {
      await ctxB.dispose();
    }
  });
});

/* ------------------------------- US-07 ------------------------------- */

test.describe("US-07 nav order", () => {
  test("AC-07.1 sidebar: Quà Tặng ngay sau Sự kiện/dịp lễ, Ký Ức sau đó", async ({ page }) => {
    await page.setViewportSize({ width: 1185, height: 900 });
    await page.context().addCookies(cookiesA);
    await page.goto("/home");
    const hrefs = await mainNav(page).locator("a").evaluateAll(nodes => nodes.map(n => n.getAttribute("href")));
    const iEvents = hrefs.indexOf("/events");
    expect(hrefs[iEvents + 1]).toBe("/gifts");
    expect(hrefs[iEvents + 2]).toBe("/timeline");
  });

  test("AC-07.2 dock 375px: Quà Tặng sau Sự kiện, vẫn có Cài đặt, không tràn", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 844 });
    await page.context().addCookies(cookiesA);
    await page.goto("/home");
    const hrefs = await mobileDock(page).locator("a").evaluateAll(nodes => nodes.map(n => n.getAttribute("href")));
    const iEvents = hrefs.indexOf("/events");
    expect(hrefs[iEvents + 1]).toBe("/gifts");
    expect(hrefs).toContain("/settings");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
});

/* ------------------------------- US-08/09/10 ------------------------------- */

test.describe("US-08/09/10 settings", () => {
  test.use({ viewport: { width: 1185, height: 1000 } });

  test("AC-08.1/10.1 bốn phân khu + thông tin tài khoản read-only đúng", async ({ page }) => {
    await page.context().addCookies(cookiesA);
    await page.goto("/settings");
    for (const title of ["Thông tin tài khoản", "Nhắc lịch & Gmail", "Quyền riêng tư & cá nhân hóa", "Quản trị dữ liệu"]) {
      await expect(page.getByRole("heading", { name: title })).toBeVisible();
    }
    await expect(page.getByText("Hoàng Đỗ")).toBeVisible();
    await expect(page.getByText(userA.email)).toBeVisible();
    await expect(page.getByText("Đã xác minh")).toBeVisible();
    await expect(page.getByText("Thành viên")).toBeVisible();
    const dateText = await page.locator(".settings-section").first().getByText("Ngày tham gia").locator("xpath=..").innerText();
    expect(dateText).toMatch(/\d{2}\/\d{2}\/\d{4}/);
  });

  test("AC-08.2 lưu tên hiển thị thành công và áp dụng toàn hệ thống", async ({ page }) => {
    await page.context().addCookies(cookiesA);
    await page.goto("/settings");
    await page.getByRole("button", { name: "Chỉnh sửa tên" }).click();
    await page.locator(".settings-section").first().locator("input").first().fill("Hoàng DN");
    await page.getByRole("button", { name: "Lưu thay đổi" }).click();
    await expect(page.getByText("Đã cập nhật thông tin tài khoản.")).toBeVisible();
    await page.goto("/home");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Hoàng DN");
  });

  test("AC-08.3 hủy sửa tên khôi phục giá trị, không gửi PATCH", async ({ page }) => {
    await page.context().addCookies(cookiesA);
    let patches = 0;
    page.on("request", r => {
      if (r.url().endsWith("/api/account/profile") && r.method() === "PATCH") patches += 1;
    });
    await page.goto("/settings");
    await page.getByRole("button", { name: "Chỉnh sửa tên" }).click();
    await page.locator(".settings-section").first().locator("input").first().fill("Tên mới");
    await page.getByRole("button", { name: "Hủy" }).click();
    await expect(page.getByText("Hoàng Đỗ")).toBeVisible();
    expect(patches).toBe(0);
  });

  test("AC-08.4 chặn tên rỗng/khoảng trắng", async ({ page }) => {
    await page.context().addCookies(cookiesA);
    await page.goto("/settings");
    await page.getByRole("button", { name: "Chỉnh sửa tên" }).click();
    const input = page.locator(".settings-section").first().locator("input").first();
    await input.fill("   ");
    await page.getByRole("button", { name: "Lưu thay đổi" }).click();
    await expect(page.getByText("Tên hiển thị không được để trống.")).toBeVisible();
  });

  test("AC-09.1 phân quyền UI Gmail: admin thấy form, user chỉ thấy trạng thái", async ({ page }) => {
    await page.context().addCookies(cookiesA);
    await page.goto("/settings");
    await expect(page.getByText("Dịch vụ gửi thông báo Gmail:")).toBeVisible();
    await expect(page.getByText("Cấu hình Gmail Hệ thống (Admin)")).toHaveCount(0);

    await page.context().clearCookies();
    await page.context().addCookies(cookiesAdmin);
    await page.goto("/settings");
    await expect(page.getByRole("heading", { name: /Cấu hình Gmail Hệ thống \(Admin\)/ })).toBeVisible();
    await expect(page.getByText("Tên người gửi")).toBeVisible();
    await expect(page.getByText("Mật khẩu ứng dụng Gmail")).toBeVisible();
    await expect.soft(page.getByText("Địa chỉ email gửi"), "AC-09.1 literal 'Địa chỉ email gửi'").toBeVisible();
    await expect(page.getByRole("button", { name: "Lưu cấu hình Gmail" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Gửi email thử nghiệm" })).toBeVisible();
  });

  test("AC-09.2 zero leak: API/HTML không chứa app password hay ciphertext", async ({ page, playwright }) => {
    expect(process.env.MAIL_SENDER_QA_TRANSPORT, "QA must use the network-free mail stub").toBe("stub");
    expect(process.env.NODE_ENV).not.toBe("production");
    const ctx = await playwright.request.newContext({ baseURL });
    try {
      await clearRateLimit();
      await ctx.post("/api/auth/sign-in/email", { data: { email: userAdmin.email, password } });
      const res = await ctx.get("/api/settings/email-sender");
      expect(res.status()).toBe(200);
      const body = await res.text();
      const parsed = JSON.parse(body);
      expect(parsed).not.toHaveProperty("appPassword");
      expect(parsed).not.toHaveProperty("app_password_ciphertext");
      expect(parsed).not.toHaveProperty("encryptionKey");
      expect(parsed.hasAppPassword === true || parsed.hasAppPassword === false || parsed.hasAppPassword === null).toBe(true);
      for (const forbidden of ["app_password_ciphertext", "encryption_key", "app_password_nonce"]) {
        expect(body.toLowerCase()).not.toContain(forbidden);
      }
      expect(body.toLowerCase()).not.toContain("abcd efgh");
      expect((await ctx.get("/api/settings/email-sender/status")).status()).toBe(200);
      const status = await (await ctx.get("/api/settings/email-sender/status")).json();
      expect(["ACTIVE", "PAUSED"]).toContain(status.status);
      const put = await ctx.put("/api/settings/email-sender", {
        data: { senderEmail: "sender@example.test", senderName: "Memoha", appPassword: "abcd efgh ijkl mnop", ...(parsed.configRevision ? { configRevision: parsed.configRevision } : {}) },
      });
      const putBody = await put.text();
      expect(put.status(), putBody).toBe(200);
      expect(putBody).not.toContain("abcd efgh ijkl mnop");
      expect(JSON.parse(putBody).status).toBe("ACTIVE");
      const testMail = await ctx.post("/api/settings/email-sender/test", { data: {} });
      expect(testMail.status(), await testMail.text()).toBe(200);
      expect(userAdmin.email.endsWith(".test"), "QA recipient must be a .test sink").toBe(true);
      const saved = await ctx.get("/api/settings/email-sender");
      expect(saved.status()).toBe(200);
      const savedBody = await saved.text();
      expect(savedBody).not.toContain("abcd efgh ijkl mnop");
      expect(savedBody).not.toContain("app_password_ciphertext");
      const savedJson = JSON.parse(savedBody);
      expect(savedJson.lastTestSucceeded).toBe(true);
      console.log("AC-09.2 mail seam:", JSON.stringify({
        nodeEnv: process.env.NODE_ENV,
        qaTransport: process.env.MAIL_SENDER_QA_TRANSPORT,
        putStatus: put.status(),
        testStatus: testMail.status(),
        lastTestSucceeded: savedJson.lastTestSucceeded,
        recipientDomain: userAdmin.email.split("@")[1],
      }));
    } finally {
      await ctx.dispose();
    }
    await page.context().addCookies(cookiesAdmin);
    await page.goto("/settings");
    const html = await page.content();
    expect(html).not.toContain("abcd efgh ijkl mnop");
  });

  test("AC-09.1b API quản trị Gmail chặn user thường (403)", async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL });
    try {
      await clearRateLimit();
      await ctx.post("/api/auth/sign-in/email", { data: { email: userA.email, password } });
      const get = await ctx.get("/api/settings/email-sender");
      expect([403, 401]).toContain(get.status());
      const put = await ctx.put("/api/settings/email-sender", {
        data: { senderEmail: "x@example.test", senderName: "X", appPassword: "y" },
      });
      expect([403, 401]).toContain(put.status());
      const test = await ctx.post("/api/settings/email-sender/test");
      expect([403, 401]).toContain(test.status());
    } finally {
      await ctx.dispose();
    }
  });

  test("AC-09.3b mốc nhắc mới được đồng bộ xuống ReminderDeliveries", async ({ request }) => {
    await signInA(request);
    const future = plusDays(40);
    await withUserContext(userA.id, tx => tx.request()
      .input("e", sql.UniqueIdentifier, EVT.bday)
      .input("date", sql.Date, future)
      .query("UPDATE dbo.SchedulesEvents SET event_date_solar=@date WHERE event_id=@e"));
    expect((await request.post("/api/settings/reminders", { data: { enabled: true } })).status()).toBe(200);
    const put = await request.put("/api/settings/reminders", { data: { offsetDays: [30, 7, 1] } });
    expect(put.status()).toBe(200);
    expect((await request.put("/api/settings/reminders", { data: { offsetDays: [30, 7, 1] } })).status()).toBe(200);
    const rows = await withUserContext(userA.id, tx =>
      tx
        .request()
        .input("u", userA.id)
        .input("e", sql.UniqueIdentifier, EVT.bday)
        .query("EXEC dbo.ManageReminderDeliveries @action='GET', @user_id=@u, @event_id=@e")
    );
    const pending = rows.recordset.filter((r: any) => r.status === "PENDING");
    const offsets = pending.map((r: any) => Number(r.offset_days)).sort((a: number, b: number) => b - a);
    console.log("AC-09.3b reminder offsets:", JSON.stringify(offsets));
    expect(offsets).toEqual([30, 7, 1]);
    expect(pending.every((r: any) => r.due_at_utc !== null)).toBe(true);
  });

  test("AC-09.3b2 bảo toàn SENT/PROCESSING và không nhân bản khi đổi mốc", async ({ request }) => {
    await signInA(request);
    const evtId = randomUUID();
    const future = plusDays(40);
    await insertEvent(userA.id, evtId, "Sinh nhật nhắc QA", "BIRTHDAY", []);
    await withUserContext(userA.id, tx => tx.request()
      .input("e", sql.UniqueIdentifier, evtId)
      .input("date", sql.Date, future)
      .query("UPDATE dbo.SchedulesEvents SET event_date_solar=@date WHERE event_id=@e"));
    expect((await request.post("/api/settings/reminders", { data: { enabled: false } })).status()).toBe(200);
    expect((await request.put("/api/settings/reminders", { data: { offsetDays: [30, 7, 1] } })).status()).toBe(200);
    expect((await request.post("/api/settings/reminders", { data: { enabled: true } })).status()).toBe(200);
    expect((await request.put("/api/settings/reminders", { data: { offsetDays: [30, 7, 1] } })).status()).toBe(200);

    // Read/seed statuses through the worker identity: runtime has no direct table grant (V008 revoke).
    const workerQuery = async (query: (req: sql.Request) => Promise<sql.IResult<any>>) => {
      const db = await new sql.ConnectionPool(databaseConfig(process.env.WORKER_DATABASE_URL!)).connect();
      try {
        return await query(db.request());
      } finally {
        await db.close();
      }
    };
    const snapshot = async () => {
      const res = await workerQuery(req => req
        .input("u", userA.id)
        .input("e", sql.UniqueIdentifier, evtId)
        .input("date", sql.Date, future)
        .query(`SELECT reminder_id, offset_days, status, due_at_utc, attempt_count, sent_at_utc, lease_until
                FROM dbo.ReminderDeliveries WHERE user_id=@u AND event_id=@e AND occurrence_date=@date ORDER BY offset_days DESC`));
      return res.recordset as any[];
    };

    const before = await snapshot();
    expect(before.map(r => Number(r.offset_days))).toEqual([30, 7, 1]);
    const sent = before.find(r => Number(r.offset_days) === 7);
    const processing = before.find(r => Number(r.offset_days) === 1);
    await workerQuery(req => req
      .input("sent", sql.UniqueIdentifier, sent.reminder_id)
      .input("proc", sql.UniqueIdentifier, processing.reminder_id)
      .query(`UPDATE dbo.ReminderDeliveries SET status='SENT', sent_at_utc=SYSUTCDATETIME(), attempt_count=1 WHERE reminder_id=@sent;
              UPDATE dbo.ReminderDeliveries SET status='PROCESSING', attempt_count=1, lease_until=DATEADD(minute,5,SYSUTCDATETIME()) WHERE reminder_id=@proc;`));

    expect((await request.put("/api/settings/reminders", { data: { offsetDays: [30, 14] } })).status()).toBe(200);
    const after = await snapshot();
    console.log("AC-09.3b2 after change:", JSON.stringify(after.map(r => ({ o: Number(r.offset_days), s: r.status }))));
    const sentAfter = after.find(r => Number(r.offset_days) === 7);
    const procAfter = after.find(r => Number(r.offset_days) === 1);
    expect(sentAfter.status).toBe("SENT");
    expect(sentAfter.reminder_id).toBe(sent.reminder_id);
    expect(sentAfter.sent_at_utc).not.toBeNull();
    expect(procAfter.status).toBe("PROCESSING");
    expect(procAfter.reminder_id).toBe(processing.reminder_id);
    expect(procAfter.lease_until).not.toBeNull();
    expect(after.filter(r => Number(r.offset_days) === 30 && r.status === "PENDING")).toHaveLength(1);
    expect(after.filter(r => Number(r.offset_days) === 14 && r.status === "PENDING")).toHaveLength(1);

    expect((await request.put("/api/settings/reminders", { data: { offsetDays: [30, 14] } })).status()).toBe(200);
    const again = await snapshot();
    expect(again).toHaveLength(after.length);
    expect(again.filter(r => r.status === "PENDING").map(r => Number(r.offset_days)).sort((a, b) => b - a)).toEqual([30, 14]);
  });

  test("AC-09.3 lưu mốc nhắc 30/7/1 và đọc lại", async ({ page, request }) => {
    await signInA(request);
    const put = await request.put("/api/settings/reminders", { data: { offsetDays: [30, 7, 1] } });
    expect(put.status(), await put.text()).toBe(200);
    expect((await put.json()).offsetDays).toEqual([30, 7, 1]);
    const got = await (await request.get("/api/settings/reminders")).json();
    expect(got.offsetDays).toEqual([30, 7, 1]);

    await page.context().addCookies(cookiesA);
    await page.goto("/settings");
    await expect(page.getByText("30 ngày")).toBeVisible();
    await page.getByRole("button", { name: "Xóa mốc 30 ngày" }).click();
    await page.getByLabel("Thêm mốc ngày").fill("14");
    await page.getByRole("button", { name: "Thêm", exact: true }).click();
    await page.getByRole("button", { name: "Lưu mốc nhắc" }).click();
    await expect(page.getByText("Đã cập nhật các mốc nhắc lịch trước.")).toBeVisible();
  });

  test("AC-09.4 chặn mốc 0 / -5 / 120 kèm câu lỗi", async ({ page, request }) => {
    await signInA(request);
    for (const bad of [[0], [-5], [120], [7, 7]]) {
      const res = await request.put("/api/settings/reminders", { data: { offsetDays: bad } });
      expect(res.status(), JSON.stringify(bad)).toBe(400);
      const msg = (await res.json()).message as string;
      expect(msg.length).toBeGreaterThan(0);
    }
    await page.context().addCookies(cookiesA);
    await page.goto("/settings");
    await page.getByLabel("Thêm mốc ngày").fill("120");
    await page.getByRole("button", { name: "Thêm", exact: true }).click();
    await expect(page.getByText("Số ngày nhắc trước phải là số nguyên từ 1 đến 90 ngày.")).toBeVisible();
  });

  test("AC-10.1 mobile 375px: 4 phân khu không tràn ngang", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 844 });
    await page.context().addCookies(cookiesA);
    await page.goto("/settings");
    for (const title of ["Thông tin tài khoản", "Nhắc lịch & Gmail", "Quyền riêng tư & cá nhân hóa", "Quản trị dữ liệu"]) {
      await expect(page.getByRole("heading", { name: title })).toBeVisible();
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
});
