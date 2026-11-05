import {
  test,
  expect,
  type Page,
  request as pwRequest,
} from "@playwright/test";
import { hash, argon2id } from "argon2";
import { randomUUID, createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools";
import { withUserContext } from "../../src/server/db/tenant";

/**
 * QA runtime spec for EVT-07 (SPEC-EVENTS-FOLLOWUP.md, 26 AC) — real SQL Server + real Next.js build.
 * Fixtures are re-seeded per test; secret values (.env.local) are never read or logged.
 */

const password = "evt7 qa pass 7";
const baseURL = process.env.PERF_BASE_URL || "http://localhost:3100";

const userA = { id: randomUUID(), email: `evt7-qa-a-${randomUUID()}@example.test` };
const userB = { id: randomUUID(), email: `evt7-qa-b-${randomUUID()}@example.test` };
const userNew = { id: randomUUID(), email: `evt7-qa-new-${randomUUID()}@example.test` };

const REL = { ba: randomUUID(), lan: randomUUID(), tuan: randomUUID(), bBa: randomUUID(), bLan: randomUUID(), bTuan: randomUUID() };
const EVT = { inMonth: randomUUID(), far: randomUUID(), second: randomUUID(), third: randomUUID(), bInMonth: randomUUID(), bFar: randomUUID(), bThird: randomUUID() };
const GIFT = { khan: randomUUID() };

function isoDate(d: Date) {
  return d.toISOString().slice(0, 10);
}
function dayInCurrentMonth(): string {
  // ONE_TIME occurrences are only listed while the date is strictly in the future.
  const now = new Date();
  const d = new Date(now);
  d.setDate(now.getDate() + 1);
  return isoDate(d);
}
function plusDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return isoDate(d);
}
const D = { inMonth: dayInCurrentMonth(), far: plusDays(45) };
const CURRENT_MONTH = new Date().getMonth() + 1;
const CURRENT_YEAR = new Date().getFullYear();

async function clearRateLimit() {
  const db = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
  try {
    await db.request().query("DELETE dbo.rateLimit");
  } finally {
    await db.close();
  }
}

async function seedUser(
  user: { id: string; email: string },
  name: string,
  opts: { role?: string; status?: string; withTypes?: boolean } = {}
) {
  const { role = "USER", status = "ACTIVE", withTypes = true } = opts;
  const db = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
  try {
    const passwordHash = await hash(password, { type: argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
    await db
      .request()
      .input("id", user.id)
      .input("email", user.email)
      .input("name", name)
      .input("role", role)
      .input("status", status)
      .input("password", passwordHash)
      .query(`
        INSERT dbo.[user] (id,name,email,emailVerified,createdAt,updatedAt,account_status,app_role)
        VALUES (@id,@name,@email,1,SYSUTCDATETIME(),SYSUTCDATETIME(),@status,@role);
        INSERT dbo.account (id,userId,accountId,providerId,password,createdAt,updatedAt)
        VALUES (NEWID(),@id,@id,'credential',@password,SYSUTCDATETIME(),SYSUTCDATETIME());
      `);
    await withUserContext(user.id, tx =>
      tx.request().input("id", user.id).query("INSERT dbo.UserSettings (user_id) VALUES (@id)")
    );
    if (withTypes) await seedTypes(user.id);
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

async function insertTabooTag(userId: string, relativeId: string, text: string) {
  await withUserContext(userId, tx =>
    tx
      .request()
      .input("userId", userId)
      .input("relativeId", sql.UniqueIdentifier, relativeId)
      .input("text", sql.NVarChar(128), text)
      .query(`
        INSERT dbo.RelativeTags (user_id,relative_id,tag_type,tag_text,normalized_tag)
        VALUES (@userId,@relativeId,'TABOO',@text,@text)
      `)
  );
}

async function insertEvent(
  userId: string,
  id: string,
  title: string,
  typeCode: string,
  date: string,
  participantIds: string[] = []
) {
  await withUserContext(userId, async tx => {
    const typeId = (await tx.request().input("userId", userId).input("code", typeCode)
      .query<{ event_type_id: string }>("SELECT event_type_id FROM dbo.UserEventTypes WHERE user_id=@userId AND seed_code=@code")).recordset[0]?.event_type_id;
    await tx
      .request()
      .input("id", sql.UniqueIdentifier, id)
      .input("userId", userId)
      .input("title", sql.NVarChar(255), title)
      .input("eventType", sql.NVarChar(64), typeCode)
      .input("typeId", sql.UniqueIdentifier, typeId || null)
      .input("solarDate", sql.Date, date)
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

async function resetA() {
  await wipeTenant(userA.id);
  await seedTypes(userA.id);
  await insertRelative(userA.id, REL.ba, "Nguyễn Văn Ba", "Ba yêu");
  await insertRelative(userA.id, REL.lan, "Trần Thị Lan", "Mẹ Lan");
  await insertRelative(userA.id, REL.tuan, "Lê Văn Tuấn", null);
  await insertTabooTag(userA.id, REL.lan, "Dị ứng phấn hoa");
  await insertEvent(userA.id, EVT.inMonth, "Sinh nhật Ba hôm nay", "BIRTHDAY", D.inMonth, [REL.ba]);
  await insertEvent(userA.id, EVT.second, "Kỷ niệm cưới", "ANNIVERSARY", D.far);
  await insertEvent(userA.id, EVT.third, "Cuộc hẹn khám", "MEETING", D.far);
  await insertGift(userA.id, GIFT.khan, REL.ba, "Khăn len", EVT.inMonth);
}

async function resetB() {
  await wipeTenant(userB.id);
  await seedTypes(userB.id);
  await insertRelative(userB.id, REL.bBa, "Nguyễn Văn Ba", "Ba yêu");
  await insertEvent(userB.id, EVT.bInMonth, "Sinh nhật Ba hôm nay", "BIRTHDAY", D.inMonth);
  await insertEvent(userB.id, EVT.bFar, "Kỷ niệm cưới", "ANNIVERSARY", D.far);
  await insertEvent(userB.id, EVT.bThird, "Cuộc hẹn khám", "MEETING", D.far);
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

async function apiFor(user: { email: string }) {
  await clearRateLimit();
  const ctx = await pwRequest.newContext({ baseURL });
  const response = await ctx.post("/api/auth/sign-in/email", { data: { email: user.email, password } });
  expect(response.status(), `sign-in ${user.email}`).toBe(200);
  return ctx;
}

const cards = (page: Page) => page.locator("ul.occasion-list > li");
const typesDialog = (page: Page) => page.getByRole("dialog", { name: /Loại dịp lễ/ });
const drawer = (page: Page) => page.locator(".event-drawer-surface");

async function openTypes(page: Page) {
  await page.getByRole("button", { name: /Loại dịp lễ/ }).click();
  await expect(typesDialog(page)).toBeVisible();
}

async function openCreate(page: Page) {
  await page.goto("/events");
  await page.getByRole("button", { name: /Thêm sự kiện/ }).first().click();
  await expect(drawer(page)).toBeVisible({ timeout: 15_000 });
}

async function fillTitle(page: Page, title: string) {
  await page.locator(".event-floating-field input").first().fill(title);
}

async function saveEvent(page: Page) {
  await page.getByRole("button", { name: /Lưu sự kiện/ }).click();
}

function parseRgb(value: string): [number, number, number, number] {
  const m = value.match(/rgba?\(([^)]+)\)/);
  if (!m) return [0, 0, 0, 0];
  const parts = m[1].split(/[,\s/]+/).filter(Boolean).map(Number);
  return [parts[0] || 0, parts[1] || 0, parts[2] || 0, parts[3] === undefined ? 1 : parts[3]];
}

function luminance([r, g, b]: [number, number, number, number]) {
  const channel = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(a: string, b: string) {
  const la = luminance(parseRgb(a));
  const lb = luminance(parseRgb(b));
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

test.beforeAll(async () => {
  await seedUser(userA, "EVT7 QA A");
  await seedUser(userB, "EVT7 QA B");
  await seedUser(userNew, "EVT7 QA New", { status: "PENDING_CONSENT", withTypes: false });
});

test.beforeEach(async () => {
  await resetA();
  await resetB();
});

test.describe("US-01 typography, compact button, MONTH default", () => {
  test("AC-01.1 typography hierarchy and AA contrast", async ({ page }) => {
    await page.context().addCookies(await sessionFor(userA));
    await page.goto("/events");
    await page.locator("#event-time-filter").selectOption("ALL");
    await expect(cards(page).first()).toBeVisible();

    const heading = page.getByRole("heading", { level: 1, name: "Sự kiện/dịp lễ" });
    const h1Style = await heading.evaluate(el => {
      const s = getComputedStyle(el);
      return { fontSize: parseFloat(s.fontSize), lineHeight: parseFloat(s.lineHeight), color: s.color, family: s.fontFamily };
    });
    expect(h1Style.fontSize).toBeGreaterThanOrEqual(24);
    expect(h1Style.lineHeight / h1Style.fontSize).toBeGreaterThan(1.05);
    expect(h1Style.lineHeight / h1Style.fontSize).toBeLessThan(1.8);

    const samples = [".event-title-button", ".event-next-date strong", ".event-reminder-counts", ".events-filters select"];
    for (const selector of samples) {
      const el = page.locator(selector).first();
      if (!(await el.count())) continue;
      const measured = await el.evaluate(node => {
        let bg = "rgba(0, 0, 0, 0)";
        let cursor: HTMLElement | null = node as HTMLElement;
        while (cursor) {
          const value = getComputedStyle(cursor).backgroundColor;
          const alpha = value.startsWith("rgba") ? parseFloat(value.split(",")[3] ?? "1") : 1;
          if (alpha > 0.5) { bg = value; break; }
          cursor = cursor.parentElement;
        }
        const s = getComputedStyle(node as HTMLElement);
        return { color: s.color, bg: bg === "rgba(0, 0, 0, 0)" ? "rgb(255, 255, 255)" : bg, size: parseFloat(s.fontSize) };
      });
      expect(measured.size, selector).toBeGreaterThanOrEqual(11);
      expect(contrast(measured.color, measured.bg), `contrast ${selector}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  test("AC-01.2 Loại dịp lễ button is compact", async ({ page }) => {
    await page.context().addCookies(await sessionFor(userA));
    await page.goto("/events");
    const trigger = page.locator(".event-types-trigger");
    const primary = page.locator(".events-header-actions .event-create-link");
    await expect(trigger).toBeVisible();
    const style = await trigger.evaluate(el => {
      const s = getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      return {
        fontSize: parseFloat(s.fontSize),
        padTop: parseFloat(s.paddingTop),
        padBottom: parseFloat(s.paddingBottom),
        height: rect.height,
        iconStroke: (el.querySelector("svg") as SVGElement | null)?.getAttribute("stroke-width"),
        hasIcon: !!el.querySelector("svg"),
      };
    });
    expect(style.fontSize).toBeLessThanOrEqual(14);
    expect(style.padTop).toBeLessThanOrEqual(10);
    expect(style.padBottom).toBeLessThanOrEqual(10);
    expect(style.hasIcon).toBeTruthy();
    expect(Number(style.iconStroke)).toBeLessThanOrEqual(1.5);
    const primaryHeight = (await primary.boundingBox())!.height;
    expect(style.height).toBeLessThanOrEqual(primaryHeight);
  });

  test("AC-01.3 default time filter is MONTH and only current-month events list", async ({ page }) => {
    await page.context().addCookies(await sessionFor(userA));
    await page.goto("/events");
    await expect(page.locator("#event-time-filter")).toHaveValue("MONTH");
    await expect(page.locator("#event-time-filter option:checked")).toHaveText("Trong tháng này");
    await expect(cards(page)).toHaveCount(1);
    await expect(page.locator(".events-list-heading strong")).toHaveText(/Sự kiện trong tháng\s*1/);
    const dateText = await page.locator(".event-next-date strong").first().innerText();
    const [day, month, year] = dateText.split(/[/.]/).map(Number);
    expect(month).toBe(CURRENT_MONTH);
    expect(year).toBe(CURRENT_YEAR);
    expect(day).toBeGreaterThan(0);
  });

  test("AC-01.4 empty state literal + quick action to ALL", async ({ page }) => {
    await wipeTenant(userB.id);
    await seedTypes(userB.id);
    await insertEvent(userB.id, EVT.bFar, "Kỷ niệm cưới", "ANNIVERSARY", D.far);
    await page.context().addCookies(await sessionFor(userB));
    await page.goto("/events");

    const empty = page.locator(".events-empty");
    await expect(empty).toBeVisible();
    await expect(page.locator(".events-empty-icon")).toBeVisible();
    await expect(page.locator("#events-empty-title")).toHaveText("Không có sự kiện nào trong tháng này");
    await expect(empty.locator("p").first()).toContainText("Bạn có thể chuyển bộ lọc sang 'Tất cả thời gian'");
    await empty.getByRole("button", { name: "Xem tất cả sự kiện" }).click();
    await expect(page.locator("#event-time-filter")).toHaveValue("ALL");
    await expect(cards(page)).toHaveCount(1);
    await expect(page.locator(".events-list-heading strong")).toHaveText(/Tất cả sự kiện\s*1/);
    await expect(page.locator(".events-empty").getByRole("link", { name: /Thêm sự kiện/ })).toHaveCount(0);
  });

  test("AC-01.5 filtering switches instantly and count matches", async ({ page }) => {
    await page.context().addCookies(await sessionFor(userA));
    await page.goto("/events");
    await page.locator("#event-time-filter").selectOption("30");
    await expect(cards(page)).toHaveCount(1);
    await expect(page.locator(".events-list-heading strong")).toHaveText(/Sắp|Tất cả sự kiện\s*1|Sự kiện trong tháng\s*1/);
    await page.locator("#event-time-filter").selectOption("ALL");
    await expect(cards(page)).toHaveCount(3);
    await expect(page.locator(".events-list-heading strong")).toHaveText(/Tất cả sự kiện\s*3/);
    await page.locator("#event-time-filter").selectOption("MONTH");
    await expect(cards(page)).toHaveCount(1);
  });
});

test.describe("US-02 user-level seed occasion types", () => {
  test("AC-02.1 all types editable and deletable, no fixed label", async ({ page }) => {
    await page.context().addCookies(await sessionFor(userA));
    await page.goto("/events");
    await openTypes(page);
    const dialog = typesDialog(page);
    await expect(dialog.getByRole("heading", { name: "Loại dịp lễ trong Memoha" })).toBeVisible();
    for (const name of ["Sinh nhật", "Kỷ niệm", "Cuộc hẹn", "Ngày lễ", "Khác"]) {
      await expect(dialog.getByRole("button", { name: `Sửa ${name}` })).toBeVisible();
      await expect(dialog.getByRole("button", { name: `Xóa ${name}` })).toBeVisible();
    }
    await expect(dialog).not.toContainText("Hệ thống cố định");
  });

  test("AC-02.2 rename a seed type via UI persists", async ({ page }) => {
    await page.context().addCookies(await sessionFor(userA));
    await page.goto("/events");
    await openTypes(page);
    const dialog = typesDialog(page);
    await dialog.getByRole("button", { name: "Sửa Sinh nhật" }).click();
    await dialog.getByLabel("Tên loại dịp mới").fill("Sinh nhật người thương");
    await dialog.getByRole("button", { name: "Lưu" }).click();
    await expect(dialog.getByRole("button", { name: "Sửa Sinh nhật người thương" })).toBeVisible();

    const rows = await withUserContext(userA.id, tx =>
      tx.request().input("userId", userA.id)
        .query<{ display_name: string }>("SELECT display_name FROM dbo.UserEventTypes WHERE user_id=@userId AND seed_code='BIRTHDAY'")
    );
    expect(rows.recordset[0]?.display_name).toBe("Sinh nhật người thương");
  });

  test("AC-02.3 renamed type label syncs on cards and dropdowns", async ({ page }) => {
    await page.context().addCookies(await sessionFor(userA));
    await page.goto("/events");
    await openTypes(page);
    const dialog = typesDialog(page);
    await dialog.getByRole("button", { name: "Sửa Sinh nhật" }).click();
    await dialog.getByLabel("Tên loại dịp mới").fill("Ngày sinh");
    await dialog.getByRole("button", { name: "Lưu" }).click();
    await expect(dialog.getByRole("button", { name: "Sửa Ngày sinh" })).toBeVisible();
    await dialog.getByRole("button", { name: "Đóng", exact: true }).click();

    await expect(page.locator(".event-card .occasion-kind").filter({ hasText: "Ngày sinh" })).toHaveCount(1);
    await expect(page.locator("#event-type-filter option", { hasText: "Ngày sinh" })).toHaveCount(1);
    await expect(page.locator("#event-type-filter option", { hasText: /^Sinh nhật$/ })).toHaveCount(0);

    await openCreate(page);
    await expect(page.locator("#new-event-type option", { hasText: "Ngày sinh" })).toHaveCount(1);
  });

  test("AC-02.4 delete in-use type is blocked (409, no auto-remap)", async ({ page, request }) => {
    await page.context().addCookies(await sessionFor(userA));
    await page.goto("/events");
    await openTypes(page);
    const dialog = typesDialog(page);
    await dialog.getByRole("button", { name: "Xóa Sinh nhật" }).click();
    const confirm = page.getByRole("alertdialog");
    await expect(confirm.getByRole("heading")).toHaveText(/Không thể xóa loại dịp/);
    await expect(confirm).toContainText("vì đang có 1 sự kiện sử dụng");
    await expect(confirm).not.toContainText("Xác nhận xóa");
    await confirm.getByRole("button", { name: "Đã hiểu" }).click();

    const ctx = await apiFor(userA);
    try {
      const types = await (await ctx.get("/api/event-types")).json();
      const bday = types.items.find((t: any) => t.seedCode === "BIRTHDAY");
      const res = await ctx.delete(`/api/event-types/${bday.id}`);
      expect(res.status()).toBe(409);
      const body = await res.json();
      expect(body.code).toBe("EVENT_TYPE_IN_USE");
      expect(body.usedEventsCount).toBe(1);
    } finally {
      await ctx.dispose();
    }
    const after = await withUserContext(userA.id, tx =>
      tx.request().input("userId", userA.id)
        .query(`SELECT (SELECT COUNT(*) FROM dbo.UserEventTypes WHERE user_id=@userId AND seed_code='BIRTHDAY') AS types,
                       (SELECT COUNT(*) FROM dbo.SchedulesEvents WHERE user_id=@userId AND event_type_id IS NULL) AS untyped`)
    );
    expect(after.recordset[0].types).toBe(1);
    expect(after.recordset[0].untyped).toBe(0);
  });

  test("AC-02.5 delete empty type removes it from popup and dropdowns", async ({ page }) => {
    const ctx = await apiFor(userA);
    let typeId = "";
    try {
      const created = await ctx.post("/api/event-types", { data: { name: "Thôi nôi" } });
      expect(created.status()).toBe(201);
      typeId = (await created.json()).id;
    } finally { await ctx.dispose(); }

    await page.context().addCookies(await sessionFor(userA));
    await page.goto("/events");
    await expect(page.locator("#event-type-filter option", { hasText: "Thôi nôi" })).toHaveCount(1);
    await openTypes(page);
    const dialog = typesDialog(page);
    await dialog.getByRole("button", { name: "Xóa Thôi nôi" }).click();
    const confirm = page.getByRole("alertdialog");
    await expect(confirm.getByRole("heading")).toHaveText("Xóa loại dịp?");
    await confirm.getByRole("button", { name: "Xác nhận xóa" }).click();
    await expect(dialog.getByRole("button", { name: "Xóa Thôi nôi" })).toHaveCount(0);
    await dialog.getByRole("button", { name: "Đóng", exact: true }).click();
    await expect(page.locator("#event-type-filter option", { hasText: "Thôi nôi" })).toHaveCount(0);
    const db = await withUserContext(userA.id, tx =>
      tx.request().input("userId", userA.id).input("id", sql.UniqueIdentifier, typeId)
        .query("SELECT COUNT(*) AS n FROM dbo.UserEventTypes WHERE user_id=@userId AND event_type_id=@id")
    );
    expect(db.recordset[0].n).toBe(0);
  });

  test("AC-02.6 tenant isolation and fresh signup seeding", async ({ page }) => {
    const ctx = await apiFor(userA);
    try {
      const types = await (await ctx.get("/api/event-types")).json();
      const bday = types.items.find((t: any) => t.seedCode === "BIRTHDAY");
      const meeting = types.items.find((t: any) => t.seedCode === "MEETING");
      expect((await ctx.patch(`/api/event-types/${bday.id}`, { data: { name: "Ngày sinh" } })).status()).toBe(200);
      expect((await ctx.delete(`/api/event-types/${meeting.id}`)).status()).toBe(409);
    } finally { await ctx.dispose(); }

    await page.context().addCookies(await sessionFor(userB));
    await page.goto("/events");
    await openTypes(page);
    const dialog = typesDialog(page);
    await expect(dialog.getByRole("button", { name: "Sửa Sinh nhật" })).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Xóa Cuộc hẹn" })).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Sửa Ngày sinh" })).toHaveCount(0);

    const ctxNew = await apiFor(userNew);
    try {
      const consent = await ctxNew.post("/api/onboarding/consent", {
        data: { purpose: "TERMS_AND_PRIVACY", policyVersion: "2026-01", accepted: true },
      });
      expect([200, 201]).toContain(consent.status());
      const types = await (await ctxNew.get("/api/event-types")).json();
      expect(types.items).toHaveLength(5);
      expect(types.items.map((t: any) => t.seedCode).sort()).toEqual(["ANNIVERSARY", "BIRTHDAY", "HOLIDAY", "MEETING", "OTHER"]);
    } finally { await ctxNew.dispose(); }

    const seeded = await withUserContext(userNew.id, tx =>
      tx.request().input("userId", userNew.id)
        .query("SELECT (SELECT COUNT(*) FROM dbo.UserEventTypeSeedState WHERE user_id=@userId) AS s, (SELECT COUNT(*) FROM dbo.UserEventTypes WHERE user_id=@userId) AS t")
    );
    expect(seeded.recordset[0].s).toBe(1);
    expect(seeded.recordset[0].t).toBe(5);
  });
});

test.describe("US-03 create event flow", () => {
  test("AC-03.1 drawer save returns 201, closes and refreshes list without F5", async ({ page }) => {
    await page.context().addCookies(await sessionFor(userA));
    const posts: number[] = [];
    page.on("response", res => {
      if (res.request().method() === "POST" && res.url().includes("/api/events")) posts.push(res.status());
    });
    await openCreate(page);
    await fillTitle(page, "Tiệc sinh nhật công ty");
    await page.locator("#new-event-type").selectOption({ label: "Sinh nhật" });
    await saveEvent(page);
    await expect(drawer(page)).toHaveCount(0, { timeout: 15_000 });
    expect(posts).toContain(201);
    await expect(page).toHaveURL(/\/events$/);
    await page.waitForTimeout(1500); // let router.back() finish remounting the list
    await expect(page.locator("#event-time-filter")).toHaveValue("ALL", { timeout: 10_000 });
    await expect(page.getByRole("button", { name: "Tiệc sinh nhật công ty" })).toBeVisible();
    const db = await withUserContext(userA.id, tx =>
      tx.request().input("userId", userA.id)
        .query("SELECT COUNT(*) AS n FROM dbo.SchedulesEvents WHERE user_id=@userId AND title=N'Tiệc sinh nhật công ty'")
    );
    expect(db.recordset[0].n).toBe(1);
  });

  test("AC-03.2 direct /events/new saves and redirects to list", async ({ page }) => {
    await page.context().addCookies(await sessionFor(userA));
    await page.goto("/events/new");
    await expect(page.locator(".event-form-page")).toBeVisible();
    await fillTitle(page, "Sự kiện từ URL trực tiếp");
    await saveEvent(page);
    await expect(page).toHaveURL(/\/events$/, { timeout: 15_000 });
    await page.locator("#event-time-filter").selectOption("ALL");
    await expect(page.getByRole("button", { name: "Sự kiện từ URL trực tiếp" })).toBeVisible();
  });

  test("AC-03.3 warm toast shown after create and disappears", async ({ page }) => {
    await page.context().addCookies(await sessionFor(userA));
    await openCreate(page);
    await fillTitle(page, "Toast kiểm tra");
    await saveEvent(page);
    const toast = page.locator(".events-toast");
    await expect(toast).toBeVisible({ timeout: 10_000 });
    await expect(toast).toHaveText("Đã tạo sự kiện 'Toast kiểm tra' thành công.");
    await expect(toast).toBeHidden({ timeout: 8_000 });
  });

  test("AC-03.4 server error keeps form data, shows error, re-enables submit", async ({ page }) => {
    await page.context().addCookies(await sessionFor(userA));
    await page.route("**/api/events", async route => {
      if (route.request().method() === "POST") {
        await route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ message: "Lỗi máy chủ giả lập QA." }) });
        return;
      }
      await route.continue();
    });
    await openCreate(page);
    await fillTitle(page, "Sự kiện lỗi server");
    await page.locator(".event-floating-field input").nth(1).fill("Đà Nẵng");
    await saveEvent(page);
    await expect(page.getByRole("alert").first()).toContainText("Lỗi máy chủ giả lập QA.", { timeout: 10_000 });
    await expect(drawer(page)).toBeVisible();
    await expect(page.locator(".event-floating-field input").first()).toHaveValue("Sự kiện lỗi server");
    await expect(page.locator(".event-floating-field input").nth(1)).toHaveValue("Đà Nẵng");
    await expect(page.getByRole("button", { name: /Lưu sự kiện/ })).toBeEnabled();
  });

  test("AC-03.5 empty and whitespace titles are blocked client-side", async ({ page }) => {
    await page.context().addCookies(await sessionFor(userA));
    let posts = 0;
    page.on("request", req => { if (req.method() === "POST" && req.url().includes("/api/events")) posts += 1; });
    await openCreate(page);
    await saveEvent(page);
    await expect(page.getByRole("alert").first()).toContainText(/Vui lòng nhập tên sự kiện|Tiêu đề sự kiện không được để trống/);
    await fillTitle(page, "   ");
    await saveEvent(page);
    await expect(page.getByRole("alert").first()).toContainText(/Vui lòng nhập tên sự kiện|Tiêu đề sự kiện không được để trống/);
    await page.waitForTimeout(700);
    expect(posts).toBe(0);
  });
});

test.describe("US-04 searchable multi-select relatives", () => {
  test("AC-04.1 picker replaces pills with combobox and placeholder", async ({ page }) => {
    await page.context().addCookies(await sessionFor(userA));
    await openCreate(page);
    const combo = page.getByRole("combobox", { name: "Tìm người liên quan" });
    await expect(combo).toBeVisible();
    await expect(combo).toHaveAttribute("placeholder", /Tìm theo tên hoặc biệt danh/);
    await expect(page.locator(".event-relative-tag")).toHaveCount(0);
    await combo.click();
    await expect(page.locator("#event-relative-options")).toBeVisible();
    await expect(page.locator("#event-relative-options")).toHaveAttribute("aria-multiselectable", "true");
  });

  test("AC-04.2 diacritic-insensitive and nickname search", async ({ page }) => {
    await page.context().addCookies(await sessionFor(userA));
    await openCreate(page);
    const combo = page.getByRole("combobox", { name: "Tìm người liên quan" });
    const options = page.locator("#event-relative-options li[role=option]");

    await combo.fill("ba");
    await expect(options).toHaveCount(1);
    await expect(options.first()).toContainText("Nguyễn Văn Ba");
    await expect(options.first()).toContainText("Ba yêu");
    await expect(options.first()).toContainText("Gia đình");

    await combo.fill("tuan");
    await expect(options).toHaveCount(1);
    await expect(options.first()).toContainText("Lê Văn Tuấn");

    await combo.fill("lan");
    await expect(options).toHaveCount(1);
    await expect(options.first()).toContainText("Trần Thị Lan");
    await expect(options.first()).toContainText("Mẹ Lan");

    await combo.fill("khong-co-ai");
    await expect(page.locator("#event-relative-options li")).toHaveText(/Không tìm thấy người phù hợp/);
  });

  test("AC-04.3 multi-select chips with name, nickname and remove button", async ({ page }) => {
    await page.context().addCookies(await sessionFor(userA));
    await openCreate(page);
    const combo = page.getByRole("combobox", { name: "Tìm người liên quan" });
    await combo.fill("ba");
    await page.locator("#event-relative-options li[role=option]").first().click();
    await combo.fill("lan");
    await page.locator("#event-relative-options li[role=option]").first().click();

    const chips = page.locator(".event-relative-chips .event-relative-chip");
    await expect(chips).toHaveCount(2);
    await expect(chips.first()).toContainText("Nguyễn Văn Ba");
    await expect(chips.first().getByRole("button", { name: "Bỏ chọn Nguyễn Văn Ba" })).toBeVisible();
    await expect(chips.nth(1)).toContainText("Trần Thị Lan");

    await combo.fill("tuan");
    await page.locator("#event-relative-options li[role=option]").first().click();
    await expect(chips).toHaveCount(3);
  });

  test("AC-04.4 removing a chip clears selection and payload", async ({ page }) => {
    await page.context().addCookies(await sessionFor(userA));
    await openCreate(page);
    const combo = page.getByRole("combobox", { name: "Tìm người liên quan" });
    await combo.fill("ba");
    await page.locator("#event-relative-options li[role=option]").first().click();
    await combo.fill("tuan");
    await page.locator("#event-relative-options li[role=option]").first().click();
    await page.locator(".event-relative-chip").filter({ hasText: "Nguyễn Văn Ba" }).getByRole("button").click();
    await expect(page.locator(".event-relative-chip").filter({ hasText: "Nguyễn Văn Ba" })).toHaveCount(0);
    await expect(page.locator(".event-relative-chip")).toHaveCount(1);

    let payload: any = null;
    page.on("request", req => {
      if (req.method() === "POST" && req.url().includes("/api/events")) payload = JSON.parse(req.postData() || "null");
    });
    await fillTitle(page, "Sự kiện một người liên quan");
    await saveEvent(page);
    await expect(drawer(page)).toHaveCount(0, { timeout: 15_000 });
    expect((payload?.participantRelativeIds || []).map((v: string) => v.toLowerCase())).toEqual([REL.tuan.toLowerCase()]);
    const db = await withUserContext(userA.id, tx =>
      tx.request()
        .input("userId", userA.id)
        .input("a", sql.UniqueIdentifier, REL.tuan)
        .input("b", sql.UniqueIdentifier, REL.ba)
        .query(`SELECT p.relative_id FROM dbo.EventParticipants p
                JOIN dbo.SchedulesEvents e ON e.event_id=p.event_id AND e.user_id=p.user_id
                WHERE p.user_id=@userId AND e.title=N'Sự kiện một người liên quan' AND p.relative_id IN (@a,@b)`)
    );
    expect(db.recordset.map((r: any) => String(r.relative_id).toLowerCase())).toEqual([REL.tuan.toLowerCase()]);
  });

  test("AC-04.5 taboo warning appears and disappears with selection", async ({ page }) => {
    await page.context().addCookies(await sessionFor(userA));
    await openCreate(page);
    const combo = page.getByRole("combobox", { name: "Tìm người liên quan" });
    await expect(page.locator('section[aria-label="Lưu ý điều kiêng kỵ"]')).toHaveCount(0);

    await combo.fill("lan");
    await page.locator("#event-relative-options li[role=option]").first().click();
    await expect(page.locator('section[aria-label="Lưu ý điều kiêng kỵ"]')).toBeVisible();
    await expect(page.locator('section[aria-label="Lưu ý điều kiêng kỵ"]')).toContainText("Dị ứng phấn hoa");

    await page.locator(".event-relative-chip").filter({ hasText: "Trần Thị Lan" }).getByRole("button").click();
    await expect(page.locator('section[aria-label="Lưu ý điều kiêng kỵ"]')).toHaveCount(0);
  });

  test("AC-04.6a keyboard selection and 375px mobile layout", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 844 });
    await page.context().addCookies(await sessionFor(userA));
    await openCreate(page);
    const combo = page.getByRole("combobox", { name: "Tìm người liên quan" });
    await combo.fill("");
    await combo.click();
    const option = page.locator("#event-relative-options li[role=option]").first();
    await expect(option).toBeVisible();
    const box = (await option.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(44);

    await page.keyboard.press("Tab");
    await combo.focus();
    await page.keyboard.press("ArrowDown");
    await expect(combo).toHaveAttribute("aria-activedescendant", /.+/);
    await page.keyboard.press("Enter");
    await expect(page.locator(".event-relative-chip")).toHaveCount(1);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    const listBox = (await page.locator("#event-relative-options").boundingBox().catch(() => null));
    if (listBox) expect(listBox.width).toBeLessThanOrEqual(375);
  });

  test("AC-04.6b Escape closes only the dropdown, not the drawer", async ({ page }) => {
    await page.context().addCookies(await sessionFor(userA));
    await openCreate(page);
    const combo = page.getByRole("combobox", { name: "Tìm người liên quan" });
    await combo.focus();
    await expect(page.locator("#event-relative-options")).toBeVisible();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(400);
    expect(await page.locator(".event-drawer-surface").count(), "Escape must keep the drawer open").toBe(1);
    expect(await page.locator("#event-relative-options").count()).toBe(0);
  });
});

test.describe("US-05 EVT-05/EVT-06 regression", () => {
  test("AC-05.1 gift block, note link and unlink still work", async ({ page }) => {
    await page.context().addCookies(await sessionFor(userA));
    await page.goto("/events");
    const card = page.locator(".event-card").first();
    await expect(card.locator(".event-gifts")).toContainText("Khăn len");
    await expect(card.locator(".event-gifts")).toContainText("Nguyễn Văn Ba");
    await expect(card.locator(".event-gifts")).toContainText("Ý tưởng");
    const noteLink = card.getByRole("link", { name: "Ghi chú quà" });
    await expect(noteLink).toHaveAttribute("href", new RegExp(`/gifts\\?eventId=${EVT.inMonth}`, "i"));

    const unlink = card.getByRole("button", { name: "Gỡ gắn" });
    const [response] = await Promise.all([
      page.waitForResponse(res => res.request().method() === "PATCH" && res.url().toLowerCase().includes(`/api/gifts/${GIFT.khan}`.toLowerCase())),
      unlink.click(),
    ]);
    expect(response.status()).toBe(200);
    await expect(card.locator(".event-gifts")).toContainText("Chưa có quà gắn với dịp này.", { timeout: 10_000 });
    const db = await withUserContext(userA.id, tx =>
      tx.request().input("userId", userA.id).input("id", sql.UniqueIdentifier, GIFT.khan)
        .query("SELECT event_id FROM dbo.UserGifts WHERE user_id=@userId AND gift_id=@id")
    );
    expect(db.recordset[0].event_id).toBeNull();
  });

  test("AC-05.2 privacy shield blurs sensitive data and restores", async ({ page }) => {
    await page.context().addCookies(await sessionFor(userA));
    await page.goto("/events");
    const sensitive = page.locator(".event-card .memoha-sensitive").first();
    await expect(sensitive).toBeVisible();
    const before = await sensitive.evaluate(el => getComputedStyle(el).filter);
    expect(before === "none" || before === "").toBeTruthy();

    const toggle = page.locator(".memoha-quick-blur-button");
    await toggle.click();
    await expect(page.locator(".app-shell")).toHaveAttribute("data-quick-blur", "true");
    await page.waitForTimeout(450);
    const blurred = await page.locator(".event-card .memoha-sensitive").first().evaluate(el => getComputedStyle(el).filter);
    expect(blurred).toMatch(/blur\([4-9](\d*)px\)|blur\(1[0-9]px\)/);

    await toggle.click();
    await expect(page.locator(".app-shell")).toHaveAttribute("data-quick-blur", "false");
    await page.waitForTimeout(450);
    const restored = await page.locator(".event-card .memoha-sensitive").first().evaluate(el => getComputedStyle(el).filter);
    expect(restored === "none" || restored === "").toBeTruthy();
  });

  test("AC-05.4 navigation order, direct route and migration integrity", async ({ page }) => {
    await page.context().addCookies(await sessionFor(userA));
    await page.goto("/events");
    const navLinks = page.getByRole("navigation", { name: "Điều hướng chính" }).getByRole("link");
    const labels = await navLinks.allInnerTexts();
    const eventsIndex = labels.findIndex(l => l.includes("Sự kiện"));
    const giftsIndex = labels.findIndex(l => l.includes("Quà"));
    expect(eventsIndex).toBeGreaterThanOrEqual(0);
    expect(giftsIndex).toBe(eventsIndex + 1);
    await expect(page.getByRole("link", { name: /Quà/ })).toHaveAttribute("href", /\/gifts/);

    const direct = await page.goto("/events/new");
    expect(direct!.status()).toBe(200);
    await expect(page.locator(".event-form-page")).toBeVisible();

    const files = readdirSync("migrations").filter(f => f.endsWith(".sql")).sort();
    const db = await new sql.ConnectionPool(databaseConfig(process.env.MIGRATION_DATABASE_URL!)).connect();
    try {
      const rows = (await db.request().query("SELECT version, checksum FROM dbo.schema_migrations")).recordset;
      for (const file of files.slice(0, 13)) {
        const version = file.slice(1, 4);
        const row = rows.find((r: any) => String(r.version) === version);
        expect(row, `ledger ${version}`).toBeTruthy();
        const source = readFileSync(`migrations/${file}`, "utf8").replaceAll("\r\n", "\n");
        expect(String(row.checksum).toLowerCase(), `checksum ${version}`).toBe(createHash("sha256").update(source).digest("hex"));
      }
      expect(rows.map((r: any) => String(r.version))).toContain("014");
    } finally { await db.close(); }
  });
});

test.describe("US-05 reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("AC-05.3 stagger motion and drawer transitions disabled", async ({ page }) => {
    await page.context().addCookies(await sessionFor(userA));
    await page.goto("/events");
    const card = page.locator(".event-card").first();
    await expect(card).toBeVisible();
    const animation = await card.evaluate(el => {
      const s = getComputedStyle(el);
      return { name: s.animationName, transition: s.transitionDuration, transform: s.transform };
    });
    expect(["none", ""]).toContain(animation.name);
    expect(animation.transform === "none" || animation.transform === "matrix(1, 0, 0, 1, 0, 0)").toBeTruthy();
    const durations = animation.transition.split(",").map(v => parseFloat(v));
    expect(Math.max(...durations)).toBeLessThanOrEqual(0.01);

    await page.getByRole("button", { name: /Thêm sự kiện/ }).first().click();
    await expect(drawer(page)).toBeVisible();
    const panel = await drawer(page).evaluate(el => {
      const s = getComputedStyle(el);
      return { opacity: parseFloat(s.opacity), transform: s.transform, transition: s.transitionDuration };
    });
    expect(panel.opacity).toBe(1);
    const panelDurations = panel.transition.split(",").map(v => parseFloat(v)).filter(v => !Number.isNaN(v));
    expect(Math.max(0, ...panelDurations)).toBeLessThanOrEqual(0.01);
  });
});

test.describe("Evidence — desktop/mobile snapshots", () => {
  test("EVT07-VISUAL desktop 1185x800 and mobile 375x844", async ({ page }) => {
    await page.context().addCookies(await sessionFor(userA));
    await page.setViewportSize({ width: 1185, height: 800 });
    await page.goto("/events");
    await page.locator("#event-time-filter").selectOption("ALL");
    await expect(cards(page).first()).toBeVisible();
    await page.waitForTimeout(600);
    await page.screenshot({ path: "tests/qa/artifacts/evt07-events-desktop.png", fullPage: true });

    await page.setViewportSize({ width: 375, height: 844 });
    await page.waitForTimeout(600);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    await page.screenshot({ path: "tests/qa/artifacts/evt07-events-mobile.png", fullPage: true });

    await openCreate(page);
    await page.waitForTimeout(400);
    await page.screenshot({ path: "tests/qa/artifacts/evt07-drawer-mobile.png", fullPage: false });
  });
});
