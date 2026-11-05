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
 * QA runtime spec for EVT-05 (SPEC-EVENTS-GIFTS.md, 28 AC) — real SQL Server + real Next.js APIs.
 * Fixture EVT-QA-01 is re-seeded before every test; IDs are deterministic per run.
 * Titles start with the AC id they prove; extra ids use the spec traceability matrix.
 */

const password = "evt qa pass 6";
const baseURL = process.env.PERF_BASE_URL || "http://localhost:3000";

const userA = { id: randomUUID(), email: `evt5-qa-a-${randomUUID()}@example.test` };
const userB = { id: randomUUID(), email: `evt5-qa-b-${randomUUID()}@example.test` };
const userEmpty = { id: randomUUID(), email: `evt5-qa-empty-${randomUUID()}@example.test` };

const REL = {
  ba: randomUUID(),
  me: randomUUID(),
  linh: randomUUID(),
  minh: randomUUID(),
  tuan: randomUUID(),
  lan: randomUUID(),
  bBinh: randomUUID(),
};

const EVT = {
  bday: randomUUID(),
  tet: randomUUID(),
  meet: randomUUID(),
  anniv: randomUUID(),
  company: randomUUID(),
  winter: randomUUID(),
  bEvent: randomUUID(),
};

const GIFT = {
  khan: randomUUID(),
  tra: randomUUID(),
  aodai: randomUUID(),
  legacy1: randomUUID(),
  legacy2: randomUUID(),
  bGift: randomUUID(),
};

const now = new Date();
function plusDays(days: number): string {
  const d = new Date(now);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}
const D = {
  meet: plusDays(10),
  company: plusDays(15),
  tet: plusDays(20),
  anniv: plusDays(45),
  winter: plusDays(60),
};
function nextBirthday(): string {
  const year = now.getMonth() > 10 || (now.getMonth() === 10 && now.getDate() > 18) ? now.getFullYear() + 1 : now.getFullYear();
  return `${year}-11-18`;
}

async function clearRateLimit() {
  const db = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
  try {
    await db.request().query("DELETE dbo.rateLimit");
  } finally {
    await db.close();
  }
}

async function seedUser(user: { id: string; email: string }, name: string) {
  const db = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
  try {
    const passwordHash = await hash(password, {
      type: argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });
    await db
      .request()
      .input("id", user.id)
      .input("email", user.email)
      .input("name", name)
      .input("password", passwordHash)
      .query(`
        INSERT dbo.[user] (id,name,email,emailVerified,createdAt,updatedAt,account_status,app_role)
        VALUES (@id,@name,@email,1,SYSUTCDATETIME(),SYSUTCDATETIME(),'ACTIVE','USER');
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

/** V014 made the five starter types per-user rows seeded at consent time; fixtures must seed them too. */
async function seedTypes(userId: string) {
  await withUserContext(userId, tx => tx.request().input("userId", userId).query(`
    IF NOT EXISTS (SELECT 1 FROM dbo.UserEventTypeSeedState WHERE user_id=@userId)
    BEGIN
      INSERT dbo.UserEventTypeSeedState(user_id) VALUES(@userId);
      INSERT dbo.UserEventTypes(user_id,display_name,normalized_name,seed_code)
      VALUES (@userId,N'Sinh nhật',N'Sinh nhật','BIRTHDAY'),(@userId,N'Kỷ niệm',N'Kỷ niệm','ANNIVERSARY'),
        (@userId,N'Cuộc hẹn',N'Cuộc hẹn','MEETING'),(@userId,N'Ngày lễ',N'Ngày lễ','HOLIDAY'),(@userId,N'Khác',N'Khác','OTHER');
    END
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
      DELETE FROM dbo.RelativeTags WHERE user_id = @userId;
      DELETE FROM dbo.Relatives WHERE user_id = @userId;
    `)
  );
}

async function insertRelative(userId: string, id: string, name: string, nickname: string | null, group: string) {
  await withUserContext(userId, tx =>
    tx
      .request()
      .input("id", sql.UniqueIdentifier, id)
      .input("userId", userId)
      .input("name", sql.NVarChar(255), name)
      .input("nick", sql.NVarChar(255), nickname)
      .input("group", sql.NVarChar(64), group)
      .query(`
        INSERT dbo.Relatives (relative_id,user_id,full_name,nickname,relationship_group)
        VALUES (@id,@userId,@name,@nick,@group)
      `)
  );
}

async function insertEvent(
  userId: string,
  id: string,
  title: string,
  eventType: string,
  date:
    | { kind: "SOLAR_ANNUAL"; month: number; day: number }
    | { kind: "ONE_TIME"; solarDate: string },
  participantIds: string[]
) {
  await withUserContext(userId, async tx => {
    const typeRow = (await tx.request().input("userId", userId).input("code", eventType)
      .query<{ event_type_id: string }>("SELECT event_type_id FROM dbo.UserEventTypes WHERE user_id=@userId AND seed_code=@code")).recordset[0];
    await tx
      .request()
      .input("id", sql.UniqueIdentifier, id)
      .input("userId", userId)
      .input("title", sql.NVarChar(255), title)
      .input("eventType", sql.NVarChar(64), eventType)
      .input("typeId", sql.UniqueIdentifier, typeRow?.event_type_id || null)
      .input("recurrence", sql.VarChar(16), date.kind)
      .input("solarDate", sql.Date, date.kind === "ONE_TIME" ? date.solarDate : null)
      .input("month", sql.TinyInt, date.kind === "SOLAR_ANNUAL" ? date.month : null)
      .input("day", sql.TinyInt, date.kind === "SOLAR_ANNUAL" ? date.day : null)
      .query(`
        INSERT dbo.SchedulesEvents
          (event_id,user_id,title,event_type,event_type_id,recurrence_type,event_date_solar,solar_month,solar_day)
        VALUES (@id,@userId,@title,@eventType,@typeId,@recurrence,@solarDate,@month,@day)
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

async function insertGift(
  userId: string,
  id: string,
  relativeId: string,
  name: string,
  status: string,
  occasion: string | null,
  eventId: string | null
) {
  await withUserContext(userId, tx =>
    tx
      .request()
      .input("id", sql.UniqueIdentifier, id)
      .input("userId", userId)
      .input("relativeId", sql.UniqueIdentifier, relativeId)
      .input("name", sql.NVarChar(255), name)
      .input("status", sql.VarChar(16), status)
      .input("occasion", sql.NVarChar(255), occasion)
      .input("eventId", sql.UniqueIdentifier, eventId)
      .query(`
        INSERT dbo.UserGifts (gift_id,user_id,relative_id,gift_name_snapshot,gift_status,target_occasion,event_id)
        VALUES (@id,@userId,@relativeId,@name,@status,@occasion,@eventId)
      `)
  );
}

async function insertReminder(userId: string, eventId: string, occurrence: string) {
  await withUserContext(userId, tx =>
    tx
      .request()
      .input("userId", userId)
      .input("eventId", sql.UniqueIdentifier, eventId)
      .input("occurrence", sql.Date, occurrence)
      .input("due", sql.DateTime2(3), new Date(`${occurrence}T00:00:00Z`))
      .query(`
        EXEC dbo.ManageReminderDeliveries
          @action='SYNC', @user_id=@userId, @event_id=@eventId,
          @occurrence_date=@occurrence, @due_at_7=@due
      `)
  );
}

async function resetA() {
  await wipeTenant(userA.id);
  await insertRelative(userA.id, REL.ba, "Ba", null, "Gia đình");
  await insertRelative(userA.id, REL.me, "Mẹ", null, "Gia đình");
  await insertRelative(userA.id, REL.linh, "Linh", "Cún Bông", "Bạn thân");
  await insertRelative(userA.id, REL.minh, "Minh", null, "Bạn bè");
  await insertRelative(userA.id, REL.tuan, "Tuấn", null, "Bạn bè");
  await insertRelative(userA.id, REL.lan, "Lan", null, "Bạn bè");

  await insertEvent(userA.id, EVT.bday, "Sinh nhật Ba", "BIRTHDAY", { kind: "SOLAR_ANNUAL", month: 11, day: 18 }, [REL.ba]);
  await insertEvent(userA.id, EVT.tet, "Tết sum vầy", "HOLIDAY", { kind: "ONE_TIME", solarDate: D.tet }, [REL.ba, REL.me]);
  await insertEvent(userA.id, EVT.meet, "Hẹn cà phê", "MEETING", { kind: "ONE_TIME", solarDate: D.meet }, [REL.linh]);
  await insertEvent(userA.id, EVT.anniv, "Kỷ niệm 5 năm", "ANNIVERSARY", { kind: "ONE_TIME", solarDate: D.anniv }, [REL.ba, REL.me]);
  await insertEvent(userA.id, EVT.company, "Họp mặt công ty", "MEETING", { kind: "ONE_TIME", solarDate: D.company }, [REL.minh, REL.tuan]);
  await insertEvent(userA.id, EVT.winter, "Kỷ niệm mùa đông", "ANNIVERSARY", { kind: "ONE_TIME", solarDate: D.winter }, [REL.ba]);

  await insertGift(userA.id, GIFT.khan, REL.ba, "Khăn len", "IDEA", "Sinh nhật", EVT.bday);
  await insertGift(userA.id, GIFT.tra, REL.ba, "Hộp trà ngon", "ORDERED", "Tết", EVT.tet);
  await insertGift(userA.id, GIFT.aodai, REL.me, "Áo dài lụa", "READY", "Tết", EVT.tet);
  await insertGift(userA.id, GIFT.legacy1, REL.ba, "Quà cũ 1", "IDEA", null, null);
  await insertGift(userA.id, GIFT.legacy2, REL.linh, "Quà cũ 2", "GIVEN", null, null);

  await insertReminder(userA.id, EVT.bday, nextBirthday());
}

async function seedB() {
  await wipeTenant(userB.id);
  await insertRelative(userB.id, REL.bBinh, "Bình", null, "Bạn bè");
  await insertEvent(userB.id, EVT.bEvent, "Sinh nhật Bình", "BIRTHDAY", { kind: "ONE_TIME", solarDate: D.meet }, [REL.bBinh]);
  await insertGift(userB.id, GIFT.bGift, REL.bBinh, "Tai nghe", "READY", "Sinh nhật", EVT.bEvent);
}

async function seedEmpty() {
  await wipeTenant(userEmpty.id);
  await insertRelative(userEmpty.id, randomUUID(), "An", null, "Bạn bè");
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
let cookiesEmpty: any[] = [];

const cards = (page: Page) => page.locator("ul.occasion-list > li");
const cardByTitle = (page: Page, title: string) => cards(page).filter({ hasText: title });
const mainNav = (page: Page) => page.getByRole("navigation", { name: "Điều hướng chính" });
const mobileDock = (page: Page) => page.getByRole("navigation", { name: "Điều hướng di động" });
const searchBox = (page: Page) => page.getByLabel("Tìm sự kiện, người thương");
const typeFilter = (page: Page) => page.getByLabel("Lọc loại dịp lễ");
const timeFilter = (page: Page) => page.getByLabel("Lọc thời gian");
const isBlurred = (locator: ReturnType<Page["locator"]>) =>
  locator.evaluate(el => getComputedStyle(el).filter.includes("blur"));

async function signInA(request: APIRequestContext) {
  await clearRateLimit();
  const res = await request.post("/api/auth/sign-in/email", { data: { email: userA.email, password } });
  expect(res.status()).toBe(200);
}

async function openEvents(page: Page) {
  await page.goto("/events");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Sự kiện/dịp lễ");
  await expect(cards(page).first()).toBeVisible();
  await page.waitForLoadState("networkidle");
}

/** EVT-07 changed the default time filter to "Trong tháng này"; older assertions need all events. */
async function showAll(page: Page) {
  await timeFilter(page).selectOption("ALL");
  await expect(page.locator(".events-list-heading strong")).toContainText("Tất cả sự kiện");
}

test.beforeAll(async () => {
  await clearRateLimit();
  await seedUser(userA, "EVT5 QA A");
  await seedUser(userB, "EVT5 QA B");
  await seedUser(userEmpty, "EVT5 QA Empty");
  await seedB();
  await seedEmpty();
  cookiesA = await sessionFor(userA);
  cookiesB = await sessionFor(userB);
  cookiesEmpty = await sessionFor(userEmpty);
});

test.afterAll(async () => {
  for (const user of [userA, userB, userEmpty]) {
    try {
      await wipeTenant(user.id);
      await withUserContext(user.id, tx =>
        tx.request().input("id", user.id).query(`
          DELETE FROM dbo.UserEventTypes WHERE user_id = @id;
          DELETE FROM dbo.UserEventTypeSeedState WHERE user_id = @id;
          DELETE FROM dbo.UserSettings WHERE user_id = @id;
        `)
      );
    } catch (error) {
      console.error("EVT5 QA cleanup failed", user.id, error);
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
});

/* ------------------------------ Điều hướng ------------------------------ */

test.describe("Điều hướng & parity ảnh mẫu", () => {
  test.use({ viewport: { width: 1185, height: 800 } });

  test("AC-09.1 desktop sidebar có mục 'Sự kiện/dịp lễ' trỏ /events và active", async ({ page }) => {
    await page.context().addCookies(cookiesA);
    await page.goto("/home");
    const labels = await mainNav(page).getByRole("link").allInnerTexts();
    console.log("AC-09.1 sidebar labels:", JSON.stringify(labels));
    await expect(mainNav(page).getByRole("link", { name: "Sự kiện/dịp lễ" })).toHaveAttribute("href", "/events");
    await page.goto("/events");
    await expect(mainNav(page).getByRole("link", { name: "Sự kiện/dịp lễ" })).toHaveAttribute("aria-current", "page");
  });

  test("AC-09.2 mobile 375px: dock có Sự kiện + Cài đặt, không tràn ngang", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 844 });
    await page.context().addCookies(cookiesA);
    await page.goto("/home");
    await expect(mobileDock(page)).toBeVisible();
    const labels = await mobileDock(page).getByRole("link").allInnerTexts();
    console.log("AC-09.2 dock labels:", JSON.stringify(labels));
    await expect(mobileDock(page).getByRole("link", { name: /Sự kiện/ })).toHaveAttribute("href", "/events");
    await expect(mobileDock(page).getByRole("link", { name: /Cài đặt/ })).toHaveAttribute("href", "/settings");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test("AC-09.3 Home có 'Xem tất cả sự kiện' mở /events", async ({ page }) => {
    await page.context().addCookies(cookiesA);
    await page.goto("/home");
    const link = page.getByRole("link", { name: /Xem tất cả sự kiện/ });
    await expect(link).toHaveAttribute("href", "/events");
    await link.click();
    await expect(page).toHaveURL(/\/events$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Sự kiện/dịp lễ");
  });

  test("AC-09.4 Người Thương có link '/events?participantId=' của người đang chọn", async ({ page }) => {
    await page.context().addCookies(cookiesA);
    await page.goto("/relationships");
    await page.locator("div.cursor-pointer.rounded-2xl").filter({ hasText: "Linh" }).locator("div.h-10.w-10").click();
    const link = page.locator('a[href^="/events?participantId="]').first();
    await expect(link).toBeVisible();
    await link.click();
    await expect(page).toHaveURL(/\/events\?participantId=/i);
    await expect(cards(page)).toHaveCount(1);
    await expect(cards(page).first()).toContainText("Hẹn cà phê");
  });

  test("PARITY-01 desktop: tiêu đề, eyebrow, nút, ô tìm, dropdown, badge, sắp xếp", async ({ page }) => {
    await page.context().addCookies(cookiesA);
    await openEvents(page);
    await expect(page.getByText("NHỮNG NGÀY ĐẶC BIỆT")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sự kiện/dịp lễ");
    await expect(page.getByRole("button", { name: /Loại dịp lễ/ })).toBeVisible();
    const addLink = page.getByRole("button", { name: /Thêm sự kiện/ }).first();
    await expect(addLink).toBeVisible();
    await expect(searchBox(page)).toHaveAttribute("placeholder", "Tìm sự kiện, người thương...");
    await expect(typeFilter(page)).toBeVisible();
    await expect(page.getByText(/Tất cả sự kiện|Sự kiện trong tháng/)).toBeVisible();
    await expect(page.getByRole("button", { name: /Ngày diễn ra/ })).toBeVisible();
  });
});

test.describe("Ảnh chụp đối chiếu ảnh mẫu", () => {
  test("VISUAL-01 desktop 1185px /events có dữ liệu", async ({ page }) => {
    await page.setViewportSize({ width: 1185, height: 800 });
    await page.context().addCookies(cookiesA);
    await page.goto("/events");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Sự kiện/dịp lễ");
    await expect(cards(page).first()).toBeVisible();
    await page.waitForLoadState("networkidle");
    await page.screenshot({ path: "tests/qa/artifacts/evt5-events-desktop.png", fullPage: false });
  });

  test("VISUAL-02 mobile 375px /events có dữ liệu", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 844 });
    await page.context().addCookies(cookiesA);
    await page.goto("/events");
    await expect(cards(page).first()).toBeVisible();
    await page.waitForLoadState("networkidle");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    await page.screenshot({ path: "tests/qa/artifacts/evt5-events-mobile.png", fullPage: false });
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(400);
    const dockTop = (await mobileDock(page).boundingBox())!.y;
    const lastCardBottom = (await cards(page).last().boundingBox())!.y + (await cards(page).last().boundingBox())!.height;
    console.log("MOBILE-DOCK", JSON.stringify({ dockTop, lastCardBottom, overlap: lastCardBottom > dockTop }));
    const dockLabels = await mobileDock(page).getByRole("link").allInnerTexts();
    console.log("MOBILE-LABELS", JSON.stringify(dockLabels));
  });
});

/* ------------------------------- Danh sách ------------------------------- */

test.describe("Danh sách sự kiện & quà", () => {
  test.use({ viewport: { width: 1185, height: 900 } });

  test.beforeEach(async ({ page }) => {
    await page.context().addCookies(cookiesA);
  });

  test("AC-01.1 thẻ sự kiện đủ tiêu đề, loại, lần tới, người liên quan có link", async ({ page }) => {
    await openEvents(page);
    const bday = cardByTitle(page, "Sinh nhật Ba");
    await expect(bday.locator(".event-title-button")).toHaveText("Sinh nhật Ba");
    await expect(bday.locator(".occasion-kind")).toHaveText(/Sinh nhật|BIRTHDAY/);
    await expect(bday).toContainText("Lần tới");
    await expect(bday).toContainText("18/11/");
    const relHref = (await bday.getByRole("link", { name: /Ba/ }).getAttribute("href")) || "";
    expect(relHref.toLowerCase()).toBe(`/relationships/${REL.ba}`.toLowerCase());
  });

  test("AC-01.2 thẻ hiện quà đã gắn: tên, người nhận, dịp, trạng thái", async ({ page }) => {
    await openEvents(page);
    const section = cardByTitle(page, "Sinh nhật Ba").getByRole("region", { name: "Quà tặng dịp này" });
    await expect(section).toContainText("Khăn len");
    await expect(section).toContainText("Ba");
    await expect(section).toContainText("Sinh nhật");
    await expect(section).toContainText("Ý tưởng");
  });

  test("AC-05.2 một sự kiện hiển thị nhiều quà đúng người nhận", async ({ page }) => {
    await openEvents(page);
    const section = cardByTitle(page, "Tết sum vầy").getByRole("region", { name: "Quà tặng dịp này" });
    await expect(section).toContainText("Hộp trà ngon");
    await expect(section).toContainText("Áo dài lụa");
    await expect(section).toContainText("Ba");
    await expect(section).toContainText("Mẹ");
  });

  test("AC-01.3 sự kiện chưa có quà hiện 'Chưa có quà' + 'Ghi chú quà'", async ({ page }) => {
    await openEvents(page);
    const section = cardByTitle(page, "Hẹn cà phê").getByRole("region", { name: "Quà tặng dịp này" });
    await expect(section).toContainText(/Chưa có quà/);
    await expect(section.getByRole("link", { name: "Ghi chú quà" })).toBeVisible();
  });

  test("AC-01.4 CTA 'Ghi chú quà' trỏ /gifts?eventId&relativeId khi có 1 người tham gia", async ({ page }) => {
    await openEvents(page);
    const link = cardByTitle(page, "Hẹn cà phê").getByRole("link", { name: "Ghi chú quà" });
    const href = (await link.getAttribute("href")) || "";
    expect(href.toLowerCase()).toBe(`/gifts?eventid=${EVT.meet}&relativeid=${REL.linh}`.toLowerCase());
  });

  test("AC-02.1 tìm theo tiêu đề không dấu, không phân biệt hoa thường", async ({ page }) => {
    await openEvents(page);
    await showAll(page);
    await searchBox(page).fill("sinh nhat");
    await expect(cards(page)).toHaveCount(1);
    await expect(cards(page).first()).toContainText("Sinh nhật Ba");
    await expect(page.getByText(/Tất cả sự kiện/).locator("span").last()).toHaveText("1");
  });

  test("AC-02.2 tìm theo biệt danh người tham gia", async ({ page }) => {
    await openEvents(page);
    await searchBox(page).fill("Cún Bông");
    await expect(cards(page)).toHaveCount(1);
    await expect(cards(page).first()).toContainText("Hẹn cà phê");
  });

  test("AC-02.3 lọc theo loại dịp lễ", async ({ page }) => {
    await openEvents(page);
    await showAll(page);
    await typeFilter(page).selectOption({ label: "Sinh nhật" });
    await expect(cards(page)).toHaveCount(1);
    await expect(cards(page).first()).toContainText("Sinh nhật Ba");
    await expect(cardByTitle(page, "Hẹn cà phê")).toHaveCount(0);
  });

  test("AC-02.4 lọc 'Sắp tới (30 ngày)'", async ({ page }) => {
    await openEvents(page);
    await timeFilter(page).selectOption("30");
    await expect(cardByTitle(page, "Hẹn cà phê")).toHaveCount(1);
    await expect(cardByTitle(page, "Tết sum vầy")).toHaveCount(1);
    await expect(cardByTitle(page, "Kỷ niệm 5 năm")).toHaveCount(0);
    await expect(cardByTitle(page, "Kỷ niệm mùa đông")).toHaveCount(0);
  });

  test("AC-02.5 mặc định xếp gần nhất trước và giữ điều khiển đảo chiều", async ({ page }) => {
    await openEvents(page);
    await showAll(page);
    const sort = page.getByRole("button", { name: /Ngày diễn ra/ });
    await expect(sort).toHaveText(/↓/);
    await expect(sort).toHaveAttribute("aria-label", /gần nhất trước/);
    const ascTitles = await cards(page).locator(".event-title-button").allInnerTexts();
    await sort.click();
    await expect(sort).toHaveText(/↑/);
    await expect(sort).toHaveAttribute("aria-label", /xa nhất trước/);
    const descTitles = await cards(page).locator(".event-title-button").allInnerTexts();
    expect(descTitles).toEqual([...ascTitles].reverse());
    expect(ascTitles.indexOf("Sinh nhật Ba")).toBeLessThan(ascTitles.indexOf("Kỷ niệm 5 năm"));
  });

  test("AC-03.1 empty state có icon lịch, tiêu đề, CTA và badge 0", async ({ page }) => {
    await page.context().clearCookies();
    await page.context().addCookies(cookiesEmpty);
    await page.goto("/events");
    await expect(page.getByText(/Không có sự kiện nào trong tháng này|Chưa có sự kiện nào/)).toBeVisible();
    await showAll(page);
    await expect(page.getByText("Chưa có sự kiện nào")).toBeVisible();
    await expect(page.getByRole("link", { name: /Thêm sự kiện/ }).last()).toHaveAttribute("href", "/events/new");
    await expect(page.getByText(/Tất cả sự kiện/).locator("span").last()).toHaveText("0");
    await expect(page.locator("main svg").first()).toBeVisible();
  });

  test("AC-03.2 lọc/tìm không có kết quả hiển thị thông báo riêng", async ({ page }) => {
    await openEvents(page);
    await showAll(page);
    await searchBox(page).fill("Không thể tìm thấy");
    await expect(cards(page)).toHaveCount(0);
    await expect(page.getByText("Không tìm thấy sự kiện nào phù hợp với bộ lọc.")).toBeVisible();
    await expect(page.getByText(/Tất cả sự kiện/).locator("span").last()).toHaveText("0");
  });

  test("AC-03.3 API 500 hiển thị role=alert, không crash", async ({ page }) => {
    await page.route("**/api/events", route => route.fulfill({ status: 500, json: { message: "boom" } }));
    await page.goto("/events");
    await expect(page.getByRole("alert").filter({ hasText: "Không thể tải danh sách sự kiện." })).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });
});

/* --------------------------- Tạo sự kiện / prefill --------------------------- */

test.describe("Tạo sự kiện", () => {
  test.use({ viewport: { width: 1185, height: 900 } });

  test("AC-04.1 nút thêm sự kiện ở header và empty state mở /events/new", async ({ page }) => {
    await page.context().addCookies(cookiesA);
    await openEvents(page);
    const addLink = page.getByRole("button", { name: /Thêm sự kiện/ }).first();
    await expect(addLink).toBeVisible();
    await addLink.click();
    await expect(page).toHaveURL(/\/events\/new$/);
    await expect(page.getByRole("heading", { name: "Tạo sự kiện mới" })).toBeVisible();
  });

  test("AC-04.2 prefill participantId, chọn loại Cuộc hẹn và lưu", async ({ page }) => {
    await page.context().addCookies(cookiesA);
    const relatives = await (await page.request.get("/api/relatives")).json();
    const linh = relatives.items.find((r: any) => r.fullName === "Linh");
    await page.goto(`/events/new?participantId=${linh.relativeId}`);
    await expect(page.locator(".event-relative-chip").filter({ hasText: "Linh" })).toBeVisible();
    await page.locator(".event-floating-field input").first().fill("Hẹn ăn tối");
    const typeSelect = page.locator("#new-event-type");
    const optionValues = await typeSelect.locator("option").evaluateAll(opts => opts.map(o => (o as HTMLOptionElement).value));
    console.log("AC-04.2 event type options:", JSON.stringify(optionValues));
    await expect.soft(typeSelect.locator("option", { hasText: "Cuộc hẹn" }), "form phải có loại Cuộc hẹn").toHaveCount(1);
    await typeSelect.selectOption({ label: "Cuộc hẹn" });
    await page.locator(".occasion-form select").nth(1).selectOption("ONE_TIME");
    await page.locator('input[type="date"]').fill(D.meet);
    await page.getByRole("button", { name: "Lưu sự kiện" }).click();
    await expect(page).toHaveURL(/\/events$/);
    await expect(cardByTitle(page, "Hẹn ăn tối")).toHaveCount(1);
    await expect(cardByTitle(page, "Hẹn ăn tối")).toContainText("Linh");
  });
});

/* --------------------------- Quà ↔ sự kiện (API) --------------------------- */

test.describe("Liên kết quà ↔ sự kiện", () => {
  test("AC-05.1 POST /api/gifts lưu eventId, GET trả eventId, CSDL có cột", async ({ request }) => {
    await signInA(request);
    const created = await request.post("/api/gifts", {
      data: { relativeId: REL.ba, giftName: "Hoa hồng", eventId: EVT.bday },
    });
    const bodyText = await created.text();
    expect(created.status(), bodyText).toBe(201);
    const createdGift = JSON.parse(bodyText);
    expect(String(createdGift.eventId).toLowerCase()).toBe(EVT.bday);
    const list = await (await request.get(`/api/gifts?eventId=${EVT.bday}`)).json();
    expect(list.items.map((g: any) => g.giftNameSnapshot)).toContain("Hoa hồng");
    expect(list.items.every((g: any) => String(g.eventId).toLowerCase() === EVT.bday)).toBe(true);
  });

  test("MIG-12 V012: cột event_id, FK participant, index và quà cũ NULL", async ({ request }) => {
    await signInA(request);
    const admin = await new sql.ConnectionPool(databaseConfig(process.env.MIGRATION_DATABASE_URL!)).connect();
    try {
      const cols = await admin.request().query(
        "SELECT COLUMN_NAME, IS_NULLABLE FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='UserGifts' AND COLUMN_NAME='event_id'"
      );
      expect(cols.recordset).toHaveLength(1);
      expect(cols.recordset[0].IS_NULLABLE).toBe("YES");
      const fk = await admin.request().query(
        "SELECT name FROM sys.foreign_keys WHERE parent_object_id=OBJECT_ID('dbo.UserGifts') AND name='FK_UserGifts_EventParticipant'"
      );
      expect(fk.recordset).toHaveLength(1);
      const idx = await admin.request().query(
        "SELECT name FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.UserGifts') AND name='IX_UserGifts_user_event_created'"
      );
      expect(idx.recordset).toHaveLength(1);

      // RLS áp dụng cả cho login quản trị khi thiếu SESSION_CONTEXT, nên đếm dữ liệu phải qua tenant context.
      const legacy = await withUserContext(userA.id, tx =>
        tx.request().input("u", userA.id).query(
          "SELECT COUNT(1) AS total, SUM(CASE WHEN event_id IS NULL THEN 1 ELSE 0 END) AS nulls FROM dbo.UserGifts WHERE user_id=@u"
        )
      );
      expect(Number(legacy.recordset[0].total)).toBeGreaterThanOrEqual(5);
      expect(Number(legacy.recordset[0].nulls)).toBeGreaterThanOrEqual(2);
    } finally {
      await admin.close();
    }
  });

  test("AC-05.3 gán quà sang sự kiện khác là move, không nhân bản", async ({ request }) => {
    await signInA(request);
    const prepared = await request.patch(`/api/gifts/${GIFT.khan}`, {
      data: { status: "GIVEN", givenAt: "2026-10-28", reactionNote: "Bạn ấy rất vui" },
    });
    expect(prepared.status()).toBe(200);
    const beforeMove = await prepared.json();
    const moved = await request.patch(`/api/gifts/${GIFT.khan}`, { data: { eventId: EVT.winter } });
    expect(moved.status()).toBe(200);
    const movedGift = await moved.json();
    expect(String(movedGift.eventId).toLowerCase()).toBe(EVT.winter);
    expect(movedGift.status).toBe(beforeMove.status);
    expect(movedGift.givenAt).toBe(beforeMove.givenAt);
    expect(movedGift.reactionNote).toBe(beforeMove.reactionNote);
    const events = await (await request.get("/api/events")).json();
    const bday = events.events.find((e: any) => String(e.eventId).toLowerCase() === EVT.bday);
    const winter = events.events.find((e: any) => String(e.eventId).toLowerCase() === EVT.winter);
    expect(bday.gifts.map((g: any) => String(g.giftId).toLowerCase())).not.toContain(GIFT.khan);
    expect(winter.gifts.map((g: any) => String(g.giftId).toLowerCase())).toContain(GIFT.khan);
    const all = await (await request.get("/api/gifts")).json();
    expect(all.items.filter((g: any) => String(g.giftId).toLowerCase() === GIFT.khan)).toHaveLength(1);
  });

  test("AC-05.4 chặn quà cho người không tham gia sự kiện", async ({ request }) => {
    await signInA(request);
    const res = await request.post("/api/gifts", {
      data: { relativeId: REL.lan, giftName: "Nến thơm", eventId: EVT.company },
    });
    expect(res.status()).toBe(400);
    expect((await res.json()).message).toBe("Người nhận quà phải là người tham gia sự kiện này.");
    const all = await (await request.get("/api/gifts")).json();
    expect(all.items.map((g: any) => g.giftNameSnapshot)).not.toContain("Nến thơm");
  });

  test("AC-06.1 bỏ gắn quà: eventId null, quà vẫn còn trong /gifts", async ({ request }) => {
    await signInA(request);
    const prepared = await request.patch(`/api/gifts/${GIFT.khan}`, {
      data: { status: "GIVEN", givenAt: "2026-10-28", reactionNote: "Bạn ấy rất vui" },
    });
    expect(prepared.status()).toBe(200);
    const beforeUnlink = await prepared.json();
    const res = await request.patch(`/api/gifts/${GIFT.khan}`, { data: { eventId: null } });
    expect(res.status()).toBe(200);
    const unlinkedGift = await res.json();
    expect(unlinkedGift.eventId).toBeNull();
    expect(unlinkedGift.status).toBe(beforeUnlink.status);
    expect(unlinkedGift.givenAt).toBe(beforeUnlink.givenAt);
    expect(unlinkedGift.reactionNote).toBe(beforeUnlink.reactionNote);
    const all = await (await request.get("/api/gifts")).json();
    const gift = all.items.find((g: any) => String(g.giftId).toLowerCase() === GIFT.khan);
    expect(gift).toBeTruthy();
    expect(gift.eventId).toBeNull();
    expect(String(gift.relativeId).toLowerCase()).toBe(REL.ba);
    const events = await (await request.get("/api/events")).json();
    expect(events.events.find((e: any) => String(e.eventId).toLowerCase() === EVT.bday).gifts).toHaveLength(0);
  });

  test("AC-06.2 xóa sự kiện: quà về eventId NULL, không mất quà", async ({ request }) => {
    await signInA(request);
    const before = await (await request.get("/api/gifts")).json();
    expect(before.items.filter((g: any) => String(g.eventId).toLowerCase() === EVT.tet)).toHaveLength(2);
    const deleted = await request.delete(`/api/events/${EVT.tet}`);
    expect(deleted.status()).toBe(204);
    const after = await (await request.get("/api/gifts")).json();
    const tetGiftIds = new Set<string>([GIFT.tra, GIFT.aodai]);
    const tetGifts = after.items.filter((g: any) => tetGiftIds.has(String(g.giftId).toLowerCase()));
    expect(tetGifts).toHaveLength(2);
    expect(tetGifts.every((g: any) => g.eventId === null)).toBe(true);
    for (const gift of tetGifts) {
      const beforeGift = before.items.find((item: any) => String(item.giftId).toLowerCase() === String(gift.giftId).toLowerCase());
      expect(gift.status).toBe(beforeGift.status);
      expect(gift.givenAt).toBe(beforeGift.givenAt);
      expect(gift.reactionNote).toBe(beforeGift.reactionNote);
    }
    const events = await (await request.get("/api/events")).json();
    expect(events.events.some((e: any) => String(e.eventId).toLowerCase() === EVT.tet)).toBe(false);
  });

  test("DB-DIRECT attach/move/unlink/delete: event_id đúng trong CSDL, không mất quà", async ({ request }) => {
    await signInA(request);
    const dbEventId = async (giftId: string) =>
      withUserContext(userA.id, tx =>
        tx
          .request()
          .input("u", userA.id)
          .input("g", sql.UniqueIdentifier, giftId)
          .query("SELECT CONVERT(varchar(36), event_id) AS eventId FROM dbo.UserGifts WHERE user_id=@u AND gift_id=@g")
      ).then(r => (r.recordset[0]?.eventId ?? null) as string | null);
    const giftCount = async () =>
      withUserContext(userA.id, tx =>
        tx.request().input("u", userA.id).query("SELECT COUNT(1) AS c FROM dbo.UserGifts WHERE user_id=@u")
      ).then(r => Number(r.recordset[0].c));

    // attach: gift mới gắn sự kiện
    const created = await request.post("/api/gifts", {
      data: { relativeId: REL.ba, giftName: "Đồng hồ", eventId: EVT.bday },
    });
    expect(created.status()).toBe(201);
    const newId = (await created.json()).giftId;
    expect(String(await dbEventId(newId)).toLowerCase()).toBe(EVT.bday);

    // move: sự kiện đổi, không nhân bản
    const countBeforeMove = await giftCount();
    expect((await request.patch(`/api/gifts/${newId}`, { data: { eventId: EVT.winter } })).status()).toBe(200);
    expect(String(await dbEventId(newId)).toLowerCase()).toBe(EVT.winter);
    expect(await giftCount()).toBe(countBeforeMove);

    // unlink: event_id NULL, row còn
    expect((await request.patch(`/api/gifts/${newId}`, { data: { eventId: null } })).status()).toBe(200);
    expect(await dbEventId(newId)).toBeNull();
    expect(await giftCount()).toBe(countBeforeMove);

    // delete event: 2 quà của Tết về NULL, rows còn
    const countBeforeDelete = await giftCount();
    expect((await request.delete(`/api/events/${EVT.tet}`)).status()).toBe(204);
    expect(await giftCount()).toBe(countBeforeDelete);
    for (const giftId of [GIFT.tra, GIFT.aodai]) {
      expect(await dbEventId(giftId)).toBeNull();
    }
  });

  test("AC-06.3 quà cũ eventId NULL không tự gán vào sự kiện", async ({ request }) => {
    await signInA(request);
    const all = await (await request.get("/api/gifts")).json();
    const legacyIds = new Set<string>([GIFT.legacy1, GIFT.legacy2]);
    const legacy = all.items.filter((g: any) => legacyIds.has(String(g.giftId).toLowerCase()));
    expect(legacy).toHaveLength(2);
    expect(legacy.every((g: any) => g.eventId === null)).toBe(true);
    const events = await (await request.get("/api/events")).json();
    const linkedIds = events.events.flatMap((e: any) => e.gifts.map((g: any) => String(g.giftId).toLowerCase())) as string[];
    expect(linkedIds).not.toContain(GIFT.legacy1);
    expect(linkedIds).not.toContain(GIFT.legacy2);
  });
});

/* --------------------------- Scope & prefill /gifts --------------------------- */

test.describe("Scope & prefill trang Quà tặng", () => {
  test.use({ viewport: { width: 1185, height: 900 } });

  test.beforeEach(async ({ page }) => {
    await page.context().addCookies(cookiesA);
  });

  test("AC-07.1 prefill khi sự kiện có 1 người tham gia", async ({ page }) => {
    const eventsApi = await (await page.request.get("/api/events")).json();
    const bdayEvent = eventsApi.events.find((e: any) => e.title === "Sinh nhật Ba");
    const relsApi = await (await page.request.get("/api/relatives")).json();
    const ba = relsApi.items.find((r: any) => r.fullName === "Ba");
    await page.goto(`/gifts?eventId=${bdayEvent.eventId}&relativeId=${ba.relativeId}`);
    await page.getByRole("button", { name: /Thêm ý tưởng quà/ }).click();
    await expect(page.getByText(new RegExp(`Gắn với sự kiện:.*${EVT.bday}`, "i"))).toBeVisible();
    const select = page.locator("form select").first();
    await expect(select.locator("option")).toHaveCount(2);
    const options = await select.locator("option").allInnerTexts();
    expect(options[1]).toContain("Ba");
    await expect.poll(async () => (await select.inputValue()).toLowerCase()).toBe(String(ba.relativeId).toLowerCase());
  });

  test("AC-07.2 nhiều người tham gia: không tự chọn người đầu tiên", async ({ page }) => {
    await page.goto(`/gifts?eventId=${EVT.tet}`);
    const addButton = page.getByRole("button", { name: /Thêm ý tưởng quà/ });
    await expect(addButton).toBeVisible({ timeout: 15000 });
    await addButton.click();
    const select = page.locator("form select").first();
    await expect(select.locator("option")).toHaveCount(3);
    const options = await select.locator("option").allInnerTexts();
    expect(options.join(" ")).toContain("Ba");
    expect(options.join(" ")).toContain("Mẹ");
    expect(await select.inputValue()).toBe("");
  });

  test("AC-07.3 scope chỉ hiện quà của sự kiện đang chọn", async ({ page }) => {
    await page.goto(`/gifts?eventId=${EVT.bday}`);
    await expect(page.getByText("Khăn len")).toBeVisible();
    await expect(page.getByText("Hộp trà ngon")).toHaveCount(0);
    await expect(page.getByText("Quà cũ 1")).toHaveCount(0);
    await expect(page.getByText("Quà cũ 2")).toHaveCount(0);
  });

  test("AC-07.4 eventId/relativeId chữ thường vẫn nhận đúng sự kiện và prefill", async ({ page }) => {
    await page.goto(`/gifts?eventId=${EVT.bday.toLowerCase()}&relativeId=${REL.ba.toLowerCase()}`);
    await page.getByRole("button", { name: /Thêm ý tưởng quà/ }).click();
    await expect(page.getByText(new RegExp(`Gắn với sự kiện:.*${EVT.bday}`, "i"))).toBeVisible();
    await expect(page.getByText("Khăn len")).toBeVisible();
    const select = page.locator("form select").first();
    await expect.poll(async () => (await select.locator("option").count())).toBeGreaterThan(1);
    await expect.poll(
      async () => (await select.inputValue()).toLowerCase(),
      { message: "prefill lowercase relativeId" }
    ).toBe(REL.ba);
  });

  test("HOME-AC-02.5/02.6 (API thật): Home → ghi chú quà prefill + scope theo sự kiện", async ({ page }) => {
    await page.goto("/home");
    const link = page.getByRole("link", { name: "Ghi chú quà" }).first();
    const href = (await link.getAttribute("href")) || "";
    expect(href.toLowerCase()).toContain(`/gifts?eventid=`);
    await link.click();
    await expect(page).toHaveURL(/\/gifts\?eventId=/i);
    await page.getByRole("button", { name: /Thêm ý tưởng quà/ }).click();
    const select = page.locator("form select").first();
    await expect.poll(async () => (await select.locator("option").count())).toBeGreaterThan(1);
    const options = await select.locator("option").allInnerTexts();
    expect(options.length).toBeGreaterThan(1);
    await expect.poll(async () => (await select.inputValue()).length).toBeGreaterThan(0);
    const visibleGiftNames = await page.locator("text=/Khăn len|Hộp trà ngon|Áo dài lụa/").allInnerTexts();
    expect(visibleGiftNames.length).toBeLessThanOrEqual(2);
  });
});

/* ------------------------------ Reminders / privacy / tenant ------------------------------ */

test.describe("Nhắc lịch, Privacy Shield, tenant", () => {
  test.use({ viewport: { width: 1185, height: 900 } });

  test("AC-08.1/08.2/08.3 mốc nhắc, hoàn thành, bật/tắt nhắc email", async ({ page }) => {
    await page.context().addCookies(cookiesA);
    await page.goto("/events");
    const bday = cardByTitle(page, "Sinh nhật Ba");
    await expect(bday).toContainText("1 mốc nhắc đang chờ");
    const complete = bday.getByRole("button", { name: "Đánh dấu đã diễn ra" });
    if (await complete.isEnabled()) {
      await complete.click();
      const done = bday.getByRole("button", { name: "Đã lưu vào dòng thời gian" });
      await expect(done).toBeVisible();
      await expect(done).toBeDisabled();
    }
    // EVT-06 đã chuyển công tắc nhắc email sang /settings (AC-01.1/01.2)
    await page.goto("/settings");
    const toggle = page.locator(".settings-toggle-row input[type=checkbox]").first();
    await expect(toggle).toBeVisible();
    await expect(toggle).toBeEnabled();
    const before = await toggle.isChecked();
    await toggle.click();
    await expect.poll(async () => toggle.isChecked()).toBe(!before);
  });

  test("AC-10.1/10.2 Privacy Shield: mờ tiêu đề/tên/quà, rõ ngày/loại/trạng thái", async ({ page }) => {
    await page.context().addCookies(cookiesA);
    await page.context().addCookies([{ name: "memoha.quick-blur", value: "1", url: baseURL }]);
    await page.goto("/events");
    const bday = cardByTitle(page, "Sinh nhật Ba");
    expect(await isBlurred(bday.locator(".event-title-button.memoha-sensitive"))).toBe(true);
    expect(await isBlurred(bday.getByRole("link", { name: /Ba/ }).locator(".memoha-sensitive"))).toBe(true);
    const section = bday.getByRole("region", { name: "Quà tặng dịp này" });
    expect(await isBlurred(section.locator(".memoha-sensitive").first())).toBe(true);
    const giftRow = section.locator("div").filter({ hasText: "Khăn len" }).first();
    expect(await isBlurred(giftRow.locator(".memoha-sensitive").nth(1))).toBe(true);
    expect(await isBlurred(bday.locator(".event-next-date"))).toBe(false);
    expect(await isBlurred(bday.locator(".occasion-kind"))).toBe(false);
    expect(await isBlurred(section.getByText(/Ý tưởng/))).toBe(false);
  });

  test("AC-10.3 tenant isolation: A không thấy sự kiện/quà của B", async ({ page }) => {
    await page.context().addCookies(cookiesA);
    await page.goto("/events");
    await expect(page.getByText("Sinh nhật Bình")).toHaveCount(0);
    await expect(page.getByText("Tai nghe")).toHaveCount(0);
    await page.context().clearCookies();
    await page.context().addCookies(cookiesB);
    await page.goto("/events");
    await expect(page.getByText("Sinh nhật Bình")).toBeVisible();
    await expect(page.getByText("Sinh nhật Ba")).toHaveCount(0);
  });

  test("AC-05.4b API chặn gắn quà vào sự kiện/sự kiện của tenant khác", async ({ request }) => {
    await signInA(request);
    const res = await request.post("/api/gifts", {
      data: { relativeId: REL.ba, giftName: "Xuyên tenant", eventId: EVT.bEvent },
    });
    expect([400, 404]).toContain(res.status());
    const all = await (await request.get("/api/gifts")).json();
    expect(all.items.map((g: any) => g.giftNameSnapshot)).not.toContain("Xuyên tenant");
  });
});
