import { test, expect, type Page, request as pwRequest } from "@playwright/test";
import { hash, argon2id } from "argon2";
import { randomUUID } from "node:crypto";
import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools";
import { withUserContext } from "../../src/server/db/tenant";

/**
 * QA runtime spec for TASK-HOME-REDESIGN (gate HOME-05).
 * Browser clock is frozen at 2026-11-01T15:30 Asia/Ho_Chi_Minh; API responses are
 * deterministic fixtures except where a test explicitly exercises the real API.
 * Every test title starts with the AC id it proves.
 */

const account = { id: randomUUID(), email: `home-qa-${randomUUID()}@example.test` };
const password = "home qa pass 6";
const FIXED_NOW = new Date("2026-11-01T15:30:00+07:00");

type Fx = {
  displayName: string | null;
  relatives: any[];
  warmth: any[];
  events: any[];
  gifts: any[];
  timelineCount: number;
  dashboardStatus: number;
  eventsStatus: number;
  giftsStatus: number;
  countStatus: number;
};

function relative(
  relativeId: string,
  fullName: string,
  relationshipGroup: string,
  lastContactAt: string | null = null,
  extra: Record<string, unknown> = {}
) {
  return {
    relativeId,
    userId: account.id,
    fullName,
    nickname: null,
    relationshipGroup,
    privateNote: null,
    introducedByNote: null,
    birthdayCalendar: null,
    solarMonth: null,
    solarDay: null,
    lunarDay: null,
    lunarMonth: null,
    lunarIsLeapMonth: null,
    lastContactAt,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...extra,
  };
}

const REL = {
  meLan: relative("rel-001", "Mẹ Lan", "Gia đình"),
  linh: relative("rel-linh", "Linh", "Bạn thân"),
  coHanh: relative("rel-ch", "Cô Hạnh", "Gia đình"),
  ba: relative("rel-ba", "Ba", "Gia đình"),
  me: relative("rel-me", "Mẹ", "Gia đình"),
  em: relative("rel-em", "Em", "Gia đình"),
  tuan: relative("rel-tuan", "Tuấn", "Bạn thân", "2026-08-26T03:00:00.000Z"),
  minhAnh: relative("rel-ma", "Minh Anh", "Bạn thân", "2026-09-20T03:00:00.000Z"),
  hoangNam: relative("rel-hn", "Hoàng Nam", "Bạn thân", "2026-10-15T03:00:00.000Z"),
  baNgoai: relative("rel-bn", "Bà Ngoại", "Gia đình", "2026-10-11T03:00:00.000Z"),
};

function event(
  eventId: string,
  title: string,
  participants: any[],
  date: any,
  eventType = "OTHER"
) {
  return {
    eventId,
    userId: account.id,
    title,
    eventType,
    date,
    location: null,
    isActive: true,
    participants,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };
}

const oneTime = (solarDate: string) => ({ recurrenceType: "ONE_TIME", solarDate });

function gift(giftId: string, eventId: string, status: string, relativeId = "rel-001") {
  return {
    giftId,
    userId: account.id,
    relativeId,
    relativeName: "Mẹ Lan",
    catalogItemId: null,
    giftNameSnapshot: `Quà ${giftId}`,
    status,
    targetOccasion: null,
    directProductUrl: null,
    givenAt: status === "GIVEN" ? "2026-10-20T00:00:00.000Z" : null,
    reactionNote: null,
    createdAt: "2026-10-01T00:00:00.000Z",
    updatedAt: "2026-10-01T00:00:00.000Z",
    eventId,
  };
}

function defaultFx(): Fx {
  return {
    displayName: "Hoàng",
    relatives: Object.values(REL),
    warmth: [REL.tuan, REL.minhAnh],
    events: [
      event("evt-001", "Sinh nhật Mẹ", [{ relativeId: "rel-001", fullName: "Mẹ Lan", nickname: null }], oneTime("2026-11-03")),
      event("evt-014", "Cà phê cùng Linh", [{ relativeId: "rel-linh", fullName: "Linh", nickname: null }], oneTime("2026-11-14")),
      event("evt-020", "Ngày Nhà giáo — thăm cô Hạnh", [{ relativeId: "rel-ch", fullName: "Cô Hạnh", nickname: null }], oneTime("2026-11-20")),
      event("evt-025", "Kỷ niệm ngày cưới", [], oneTime("2026-11-25")),
      event("evt-028", "Cà phê cuối tuần", [], oneTime("2026-11-28")),
      event(
        "evt-tet",
        "Tết cùng gia đình",
        [
          { relativeId: "rel-ba", fullName: "Ba", nickname: null },
          { relativeId: "rel-me", fullName: "Mẹ", nickname: null },
          { relativeId: "rel-em", fullName: "Em", nickname: null },
        ],
        oneTime("2026-12-30")
      ),
    ],
    gifts: [
      gift("g-order", "evt-001", "ORDERED"),
      gift("g-ready", "evt-014", "READY", "rel-linh"),
      gift("g-given", "evt-020", "GIVEN", "rel-ch"),
      gift("g-idea", "evt-025", "IDEA"),
    ],
    timelineCount: 18,
    dashboardStatus: 200,
    eventsStatus: 200,
    giftsStatus: 200,
    countStatus: 200,
  };
}

async function mockApis(page: Page, fx: Fx) {
  await page.route("**/api/dashboard", route =>
    route.fulfill({
      status: fx.dashboardStatus,
      json:
        fx.dashboardStatus === 200
          ? { displayName: fx.displayName, relatives: fx.relatives, warmthSuggestions: fx.warmth }
          : { message: "Dashboard unavailable" },
    })
  );
  await page.route("**/api/events", route =>
    route.fulfill({
      status: fx.eventsStatus,
      json: fx.eventsStatus === 200 ? { events: fx.events } : { message: "Events unavailable" },
    })
  );
  await page.route("**/api/gifts", route =>
    route.fulfill({
      status: fx.giftsStatus,
      json: fx.giftsStatus === 200 ? { items: fx.gifts } : { message: "Gifts unavailable" },
    })
  );
  await page.route("**/api/timeline/count", route =>
    route.fulfill({
      status: fx.countStatus,
      json: fx.countStatus === 200 ? { count: fx.timelineCount } : { message: "Count unavailable" },
    })
  );
  await page.route("**/api/relatives", route => route.fulfill({ json: { items: fx.relatives } }));
}

let sessionCookies: any[] = [];
const baseURL = process.env.PERF_BASE_URL || "http://localhost:3000";

async function login(page: Page) {
  await page.context().addCookies(sessionCookies);
}

async function openHome(page: Page, fx: Fx, time: Date = FIXED_NOW) {
  await page.clock.setFixedTime(time);
  await mockApis(page, fx);
  await page.goto("/home");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
}

const eventRegion = (page: Page) => page.getByRole("region", { name: "Những dịp sắp tới" });
const warmthRegion = (page: Page) => page.getByRole("region", { name: "Gợi ý kết nối" });
const nudgeRegion = (page: Page) => page.getByRole("region", { name: "Lời nhắc ấm áp" });
const statsRegion = (page: Page) => page.getByRole("region", { name: "Thống kê tổng quan" });
const calendarRegion = (page: Page) => page.getByRole("region", { name: "Lịch tháng" });
const dialog = (page: Page) => page.getByRole("dialog");

test.beforeAll(async () => {
  const db = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
  try {
    await db.request().query("DELETE dbo.rateLimit");
    const passwordHash = await hash(password, { type: argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
    await db
      .request()
      .input("id", account.id)
      .input("email", account.email)
      .input("password", passwordHash)
      .query(`
        INSERT dbo.[user] (id,name,email,emailVerified,createdAt,updatedAt,account_status,app_role)
        VALUES (@id,N'Hoàng',@email,1,SYSUTCDATETIME(),SYSUTCDATETIME(),'ACTIVE','USER');
        INSERT dbo.account (id,userId,accountId,providerId,password,createdAt,updatedAt)
        VALUES (NEWID(),@id,@id,'credential',@password,SYSUTCDATETIME(),SYSUTCDATETIME());
      `);
    await withUserContext(account.id, tx =>
      tx.request().input("id", account.id).query("INSERT dbo.UserSettings (user_id) VALUES (@id)")
    );
  } finally {
    await db.close();
  }

  const context = await pwRequest.newContext({ baseURL });
  try {
    const response = await context.post("/api/auth/sign-in/email", { data: { email: account.email, password } });
    expect(response.status(), "one-time sign-in must succeed").toBe(200);
    sessionCookies = (await context.storageState()).cookies;
  } finally {
    await context.dispose();
  }
});

test.afterAll(async () => {
  try {
    await withUserContext(account.id, tx =>
      tx.request().query(`
        DELETE FROM dbo.InteractionNotes WHERE user_id = '${account.id}';
        DELETE FROM dbo.RelativeTags WHERE user_id = '${account.id}';
        DELETE FROM dbo.Relatives WHERE user_id = '${account.id}';
        DELETE FROM dbo.UserSettings WHERE user_id = '${account.id}';
      `)
    );
  } catch (error) {
    console.error("QA CRM cleanup failed", error);
  }
  const db = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
  try {
    await db.request().query(`
      DELETE FROM dbo.[session] WHERE userId = '${account.id}';
      DELETE FROM dbo.account WHERE userId = '${account.id}';
      DELETE FROM dbo.[user] WHERE id = '${account.id}';
    `);
  } finally {
    await db.close();
  }
});

test.beforeEach(async ({ page }) => {
  await login(page);
});

/* ------------------------------- US-01 ------------------------------- */

test("AC-01.1 hiển thị lời chào, ngày tháng và phụ đề chính xác", async ({ page }) => {
  const fx = defaultFx();
  await openHome(page, fx);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Chào buổi chiều, Hoàng 🌿");
  await expect(page.getByText("Chủ Nhật, 1 tháng 11, 2026")).toBeVisible();
  await expect(
    page.getByText("Một góc yên bình để gom góp điều nhỏ cho người bạn thương.")
  ).toBeVisible();
});

test("AC-01.2 fallback 'bạn' khi tên rỗng/null, không lộ null/undefined", async ({ page }) => {
  const fx = defaultFx();
  fx.displayName = null;
  await openHome(page, fx, new Date("2026-11-02T08:15:00+07:00"));
  const h1 = page.getByRole("heading", { level: 1 });
  await expect(h1).toHaveText("Chào buổi sáng, bạn 🌿");
  await expect(h1).not.toContainText("null");
  await expect(h1).not.toContainText("undefined");
});

test("AC-01.3 lời chào đúng 4 khung giờ", async ({ page }) => {
  const fx = defaultFx();
  fx.displayName = "An";
  const buckets: Array<[string, string]> = [
    ["2026-11-01T07:00:00+07:00", "Chào buổi sáng, An 🌿"],
    ["2026-11-01T12:30:00+07:00", "Chào buổi trưa, An 🌿"],
    ["2026-11-01T16:45:00+07:00", "Chào buổi chiều, An 🌿"],
    ["2026-11-01T20:00:00+07:00", "Chào buổi tối, An 🌿"],
  ];
  await page.clock.setFixedTime(new Date(buckets[0][0]));
  await mockApis(page, fx);
  for (const [iso, expected] of buckets) {
    await page.clock.setFixedTime(new Date(iso));
    await page.goto("/home");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(expected);
  }
});

test("AC-01.4 + AC-08.1/08.2 Privacy Shield làm mờ tên và bật/tắt đúng cookie + attribute", async ({ page }) => {
  const fx = defaultFx();
  await openHome(page, fx);
  const shell = page.locator(".app-shell");
  await expect(shell).toHaveAttribute("data-privacy-shield", "false");

  await page.getByRole("button", { name: "Bật Privacy Shield" }).click();
  await expect(shell).toHaveAttribute("data-privacy-shield", "true");
  const cookies = await page.context().cookies();
  expect(cookies.find(c => c.name === "memoha.quick-blur")?.value).toBe("1");

  const greetingName = page.getByRole("heading", { level: 1 }).locator("span.sensitive-content");
  await expect(greetingName).toHaveText("Hoàng");
  const filterOn = await greetingName.evaluate(el => getComputedStyle(el).filter);
  expect(filterOn).toContain("blur");

  const firstEvent = eventRegion(page).getByRole("listitem").first();
  await expect(firstEvent.locator(".sensitive-content").first()).toContainText("ML");
  expect(await firstEvent.locator(".sensitive-content").first().evaluate(el => getComputedStyle(el).filter)).toContain("blur");
  expect(await warmthRegion(page).locator(".sensitive-content").first().evaluate(el => getComputedStyle(el).filter)).toContain("blur");

  await page.getByRole("button", { name: "Tắt Privacy Shield" }).click();
  await expect(shell).toHaveAttribute("data-privacy-shield", "false");
  expect((await page.context().cookies()).find(c => c.name === "memoha.quick-blur")?.value).toBe("0");
  expect(await greetingName.evaluate(el => getComputedStyle(el).filter)).toBe("none");
});

/* ------------------------------- US-02 ------------------------------- */

test("AC-02.1a sắp xếp 3 sự kiện, đếm ngược, avatar ML và tên người tham gia", async ({ page }) => {
  const fx = defaultFx();
  fx.events = fx.events.slice(0, 3);
  await openHome(page, fx);
  const cards = eventRegion(page).getByRole("listitem");
  await expect(cards).toHaveCount(3);
  await expect(cards.nth(0)).toContainText("Sinh nhật Mẹ");
  await expect(cards.nth(1)).toContainText("Cà phê cùng Linh");
  await expect(cards.nth(2)).toContainText("Ngày Nhà giáo — thăm cô Hạnh");
  await expect(cards.nth(0).getByText("ML", { exact: true })).toBeVisible();
  await expect(cards.nth(0)).toContainText("còn 2 ngày");
  await expect(cards.nth(0)).toContainText("Mẹ Lan");
  await expect(cards.nth(0).locator("time")).toHaveAttribute("datetime", "2026-11-03");
});

test("AC-02.1b dòng ngày hiển thị định dạng Việt Nam dd/mm/yyyy", async ({ page }) => {
  const fx = defaultFx();
  fx.events = fx.events.slice(0, 3);
  await openHome(page, fx);
  await expect(eventRegion(page).getByRole("listitem").first().locator("time")).toHaveText("03/11/2026");
});

test("AC-02.2 hiển thị đúng 5 huy hiệu trạng thái quà", async ({ page }) => {
  const fx = defaultFx();
  await openHome(page, fx);
  const cards = eventRegion(page).getByRole("listitem");
  await expect(cards.nth(0)).toContainText("Đã đặt quà");
  await expect(cards.nth(1)).toContainText("Quà đã sẵn sàng");
  await expect(cards.nth(2)).toContainText("Đã tặng quà");
  await expect(cards.nth(3)).toContainText("Có ý tưởng quà");
  await expect(cards.nth(4)).toContainText("Chưa liên kết quà");
});

test("AC-02.3 'Xem tất cả sự kiện' điều hướng /events", async ({ page }) => {
  const fx = defaultFx();
  await openHome(page, fx);
  await eventRegion(page).getByRole("link", { name: /Xem tất cả sự kiện/ }).click();
  await expect(page).toHaveURL(/\/events$/);
});

test("AC-02.4 'Lên lịch hẹn' 1 người: query participantId, chọn sẵn, không ép MEETING", async ({ page }) => {
  const fx = defaultFx();
  await openHome(page, fx);
  const card = eventRegion(page).getByRole("listitem").first();
  await expect(card.getByRole("link", { name: "Lên lịch hẹn" })).toHaveAttribute(
    "href",
    "/events/new?participantId=rel-001"
  );
  await card.getByRole("link", { name: "Lên lịch hẹn" }).click();
  await expect(page).toHaveURL(/\/events\/new\?participantId=rel-001$/);
  await expect(page.getByRole("button", { name: /Mẹ Lan \(Gia đình\) ✓/ })).toBeVisible();
  await expect(page.locator("select").first()).toHaveValue("BIRTHDAY");
});

test("AC-02.5 'Ghi chú quà' 1 người: URL đúng và form gán sẵn event/relative", async ({ page }) => {
  const fx = defaultFx();
  await openHome(page, fx);
  const card = eventRegion(page).getByRole("listitem").first();
  const giftLink = card.getByRole("link", { name: "Ghi chú quà" });
  await expect(giftLink).toHaveAttribute("href", "/gifts?eventId=evt-001&relativeId=rel-001");
  await giftLink.click();
  await expect(page).toHaveURL(/\/gifts\?eventId=evt-001&relativeId=rel-001$/);
  await expect(page).not.toHaveURL(/\/gifts\/new/);

  await page.locator("main button").filter({ has: page.locator("svg.lucide-plus") }).first().click();
  const form = page.locator("form").last();
  await expect(form.locator("select").first()).toHaveValue("rel-001");
  await expect(form.getByText(/evt-001/)).toBeVisible();
});

test("AC-02.6 sự kiện nhiều người: avatar B + badge +2, phụ đề và CTA không query", async ({ page }) => {
  const fx = defaultFx();
  await openHome(page, fx);
  const card = eventRegion(page).getByRole("listitem").filter({ hasText: "Tết cùng gia đình" });
  await expect(card.getByText("B", { exact: true })).toBeVisible();
  await expect(card.getByText("+2", { exact: true })).toBeVisible();
  await expect(card).toContainText("Ba và 2 người khác");
  await expect(card.getByRole("link", { name: "Lên lịch hẹn" })).toHaveAttribute("href", "/events/new");
  await expect(card.getByRole("link", { name: "Ghi chú quà" })).toHaveAttribute("href", "/gifts?eventId=evt-tet");

  await card.getByRole("link", { name: "Ghi chú quà" }).click();
  await expect(page).toHaveURL(/\/gifts\?eventId=evt-tet$/);
  await page.locator("main button").filter({ has: page.locator("svg.lucide-plus") }).first().click();
  const select = page.locator("form").last().locator("select").first();
  await expect(select.locator("option")).toHaveCount(4);
  await expect(select).toHaveValue("");
});

test("AC-02.7 loading sự kiện hiển thị 3 skeleton, không báo lỗi", async ({ page }) => {
  const fx = defaultFx();
  let release: () => void = () => {};
  const gate = new Promise<void>(resolve => (release = resolve));
  await page.route("**/api/events", async route => {
    await gate;
    await route.fulfill({ json: { events: fx.events } });
  });
  await page.route("**/api/dashboard", route => route.fulfill({ json: { displayName: fx.displayName, relatives: fx.relatives, warmthSuggestions: fx.warmth } }));
  await page.route("**/api/gifts", route => route.fulfill({ json: { items: fx.gifts } }));
  await page.route("**/api/timeline/count", route => route.fulfill({ json: { count: fx.timelineCount } }));
  await page.clock.setFixedTime(FIXED_NOW);
  await page.goto("/home");
  const skeletons = eventRegion(page).locator(".animate-pulse");
  await expect(skeletons).toHaveCount(3);
  await expect(eventRegion(page).getByRole("alert")).toHaveCount(0);
  release();
  await expect(eventRegion(page).getByRole("listitem").first()).toBeVisible();
});

test("AC-02.8 empty state sự kiện + nút tạo sự kiện đầu tiên", async ({ page }) => {
  const fx = defaultFx();
  fx.events = [];
  await openHome(page, fx);
  await expect(eventRegion(page)).toContainText("Chưa có sự kiện nào sắp tới trong khu vườn của bạn.");
  const cta = eventRegion(page).getByRole("link", { name: "Tạo sự kiện đầu tiên" });
  await expect(cta).toBeVisible();
  await cta.click();
  await expect(page).toHaveURL(/\/events\/new$/);
});

test("AC-02.9 lỗi tải sự kiện hiển thị thông báo và nút Thử lại gọi lại API", async ({ page }) => {
  const fx = defaultFx();
  let calls = 0;
  await mockApis(page, fx);
  await page.unroute("**/api/events");
  await page.route("**/api/events", async route => {
    calls += 1;
    if (calls === 1) return route.fulfill({ status: 500, json: { message: "boom" } });
    return route.fulfill({ json: { events: fx.events } });
  });
  await page.clock.setFixedTime(FIXED_NOW);
  await page.goto("/home");
  const alert = eventRegion(page).getByRole("alert");
  await expect(alert).toContainText("Không thể tải danh sách sự kiện. Vui lòng thử lại.");
  const callsBeforeRetry = calls;
  await alert.getByRole("button", { name: "Thử lại" }).click();
  await expect(eventRegion(page).getByRole("listitem").first()).toBeVisible();
  expect(calls, "Thử lại phải phát sinh request mới").toBeGreaterThan(callsBeforeRetry);
});

/* ------------------------------- US-03 ------------------------------- */

test("AC-03.1 lịch tháng 11/2026 đủ cấu trúc, ngày 1 ở cột CN và được đánh dấu hôm nay", async ({ page }) => {
  const fx = defaultFx();
  await openHome(page, fx);
  const cal = calendarRegion(page);
  await expect(cal.getByRole("heading", { name: "Tháng 11, 2026" })).toBeVisible();
  for (const label of ["T2", "T3", "T4", "T5", "T6", "T7", "CN"]) {
    await expect(cal.getByText(label, { exact: true })).toBeVisible();
  }
  const dayButtons = cal.getByRole("button").filter({ hasText: /^\d+$/ });
  await expect(dayButtons).toHaveCount(30);
  const day1 = cal.getByRole("button", { name: "1", exact: true });
  await expect(day1).toHaveClass(/border-primary/);
  const grid = cal.locator(".grid.grid-cols-7").last();
  const day1Box = await day1.boundingBox();
  const cnHeader = await cal.getByText("CN", { exact: true }).boundingBox();
  expect(day1Box!.x).toBeGreaterThan(cnHeader!.x - 30);
});

test("AC-03.2 chỉ ngày 3 và 20 có dấu chấm sự kiện", async ({ page }) => {
  const fx = defaultFx();
  fx.events = [fx.events[0], fx.events[2]];
  await openHome(page, fx);
  const cal = calendarRegion(page);
  const dotted = cal.locator("button", { has: page.locator("span.absolute") });
  await expect(dotted).toHaveCount(2);
  await expect(dotted.nth(0)).toHaveText("3");
  await expect(dotted.nth(1)).toHaveText("20");
});

test("AC-03.3 chuyển tháng sau/trước cập nhật tiêu đề và số ngày", async ({ page }) => {
  const fx = defaultFx();
  await openHome(page, fx);
  const cal = calendarRegion(page);
  await cal.getByRole("button", { name: "Tháng sau" }).click();
  await expect(cal.getByRole("heading", { name: "Tháng 12, 2026" })).toBeVisible();
  await expect(cal.getByRole("button").filter({ hasText: /^\d+$/ })).toHaveCount(31);
  await cal.getByRole("button", { name: "Tháng trước" }).click();
  await expect(cal.getByRole("heading", { name: "Tháng 11, 2026" })).toBeVisible();
});

test("AC-03.4 chọn ngày 3 lọc đúng 1 sự kiện, chọn lại bỏ lọc", async ({ page }) => {
  const fx = defaultFx();
  fx.events = fx.events.slice(0, 3);
  await openHome(page, fx);
  const cal = calendarRegion(page);
  const day3 = cal.getByRole("button", { name: "3", exact: true });
  await day3.click();
  await expect(day3).toHaveClass(/bg-terracotta/);
  const cards = eventRegion(page).getByRole("listitem");
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText("Sinh nhật Mẹ");
  await day3.click();
  await expect(eventRegion(page).getByRole("listitem")).toHaveCount(3);
});

test("AC-03.5 chọn ngày trống hiển thị thông báo đúng ngày", async ({ page }) => {
  const fx = defaultFx();
  await openHome(page, fx);
  await calendarRegion(page).getByRole("button", { name: "5", exact: true }).click();
  await expect(eventRegion(page)).toContainText("Không có sự kiện nào trong ngày 05/11/2026.");
});

/* ------------------------------- US-04 ------------------------------- */

test("AC-04.1/04.2 danh sách gợi ý đúng thứ tự, avatar và câu hành động", async ({ page }) => {
  const fx = defaultFx();
  await openHome(page, fx);
  const rows = warmthRegion(page).getByRole("listitem");
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText("Tuấn · 67 ngày");
  await expect(rows.nth(0).getByText("T", { exact: true })).toBeVisible();
  await expect(rows.nth(0)).toContainText("Gọi điện hỏi thăm");
  await expect(rows.nth(0).getByRole("button", { name: "Ghi nhanh" })).toBeVisible();
  await expect(rows.nth(1)).toContainText("Minh Anh · 42 ngày");
  await expect(rows.nth(1).getByText("MA", { exact: true })).toBeVisible();
  await expect(rows.nth(1)).toContainText("Hẹn cà phê trò chuyện");
  await expect(warmthRegion(page)).not.toContainText("Bà Ngoại");
  await expect(warmthRegion(page)).not.toContainText("Hoàng Nam");
});

test("AC-04.3 'Ghi nhanh' mở modal chọn sẵn người, 'Gửi tin nhắn', focus textarea", async ({ page }) => {
  const fx = defaultFx();
  fx.warmth = [REL.tuan, REL.minhAnh];
  await openHome(page, fx);
  const minhAnhRow = warmthRegion(page).getByRole("listitem").filter({ hasText: "Minh Anh" });
  await minhAnhRow.getByRole("button", { name: "Ghi nhanh" }).click();
  const modal = dialog(page);
  await expect(modal).toBeVisible();
  await expect(modal.locator("select")).toHaveValue("rel-ma");
  await expect(modal.getByRole("button", { name: "Gửi tin nhắn" })).toHaveClass(/bg-primary/);
  await expect(modal.getByPlaceholder(/Vừa gọi điện/)).toBeFocused();
});

test("AC-04.4 empty state khi mọi người thân đều được kết nối", async ({ page }) => {
  const fx = defaultFx();
  fx.warmth = [];
  await openHome(page, fx);
  await expect(warmthRegion(page)).toContainText(
    "Tuyệt vời! Bạn đang duy trì kết nối rất tốt với những người bạn thương."
  );
  await expect(warmthRegion(page).getByRole("listitem")).toHaveCount(0);
  await expect(warmthRegion(page).getByRole("button")).toHaveCount(0);
});

test("AC-04.5 Privacy Shield làm mờ tên + avatar, không mờ số ngày/nút", async ({ page }) => {
  const fx = defaultFx();
  await openHome(page, fx);
  await page.getByRole("button", { name: "Bật Privacy Shield" }).click();
  const row = warmthRegion(page).getByRole("listitem").filter({ hasText: "Minh Anh" });
  expect(await row.locator(".sensitive-content").first().evaluate(el => getComputedStyle(el).filter)).toContain("blur");
  const days = row.getByText(/· 42 ngày/);
  expect(await days.evaluate(el => getComputedStyle(el).filter)).toBe("none");
  expect(await row.getByRole("button", { name: "Ghi nhanh" }).evaluate(el => getComputedStyle(el).filter)).toBe("none");
});

/* ------------------------------- US-05 ------------------------------- */

test("AC-05.1 nhắc nhẹ sự kiện 2 ngày, quà ORDERED", async ({ page }) => {
  const fx = defaultFx();
  await openHome(page, fx);
  await expect(nudgeRegion(page)).toContainText(
    "Nhắc nhẹ: Sinh nhật Mẹ còn 2 ngày nữa — bạn đã đặt quà rồi, đừng quên gửi lời chúc nhé."
  );
});

test("AC-05.2 nhắc nhẹ sự kiện 5 ngày chưa có quà + link /gifts?eventId=evt-02", async ({ page }) => {
  const fx = defaultFx();
  fx.events = [event("evt-02", "Ngày Nhà giáo — thăm cô Hạnh", [{ relativeId: "rel-ch", fullName: "Cô Hạnh" }], oneTime("2026-11-06"))];
  fx.gifts = [];
  await openHome(page, fx);
  await expect(nudgeRegion(page)).toContainText(
    "Nhắc nhẹ: Ngày Nhà giáo — thăm cô Hạnh còn 5 ngày nữa — sự kiện chưa được liên kết quà tặng."
  );
  await expect(nudgeRegion(page).getByRole("link", { name: "liên kết quà tặng" })).toHaveAttribute(
    "href",
    "/gifts?eventId=evt-02"
  );
});

test("AC-05.3 không có sự kiện trong 14 ngày hiển thị câu truyền cảm hứng", async ({ page }) => {
  const fx = defaultFx();
  fx.events = [event("evt-far", "Sự kiện xa", [], oneTime("2026-12-20"))];
  await openHome(page, fx);
  await expect(nudgeRegion(page).locator("p").first()).toHaveText(
    "Khu vườn của bạn đang yên bình. Hãy dành chút thời gian thăm hỏi những người bạn thương."
  );
});

/* ------------------------------- US-06 ------------------------------- */

test("AC-06.1 thống kê 5/18/3 đúng API và đúng liên kết", async ({ page }) => {
  const fx = defaultFx();
  fx.relatives = Object.values(REL).slice(0, 5);
  fx.timelineCount = 18;
  fx.gifts = [gift("g1", "evt-001", "GIVEN"), gift("g2", "evt-014", "GIVEN"), gift("g3", "evt-020", "GIVEN")];
  await openHome(page, fx);
  const stats = statsRegion(page);
  const people = stats.getByRole("link", { name: /Người thương/ });
  const memories = stats.getByRole("link", { name: /Kỷ ức đã lưu/ });
  const gifts = stats.getByRole("link", { name: /Món quà đã trao/ });
  await expect(people).toContainText("5");
  await expect(memories).toContainText("18");
  await expect(gifts).toContainText("3");
  await expect(people).toHaveAttribute("href", "/relationships");
  await expect(memories).toHaveAttribute("href", "/timeline");
  await expect(gifts).toHaveAttribute("href", "/gifts");
});

test("AC-06.2 người dùng mới hiển thị 0, không có 128/24 cứng", async ({ page }) => {
  const fx = defaultFx();
  fx.relatives = [];
  fx.warmth = [];
  fx.timelineCount = 0;
  fx.gifts = [];
  await openHome(page, fx);
  const stats = statsRegion(page);
  await expect(stats.getByRole("link", { name: /Người thương/ })).toContainText("0");
  await expect(stats.getByRole("link", { name: /Kỷ ức đã lưu/ })).toContainText("0");
  await expect(stats.getByRole("link", { name: /Món quà đã trao/ })).toContainText("0");
  await expect(stats).not.toContainText("128");
  await expect(stats).not.toContainText("24");
});

test("AC-06.3 timeline count loading hiển thị skeleton, không nháy số 0", async ({ page }) => {
  const fx = defaultFx();
  let release: () => void = () => {};
  const gate = new Promise<void>(resolve => (release = resolve));
  await page.route("**/api/dashboard", route => route.fulfill({ json: { displayName: fx.displayName, relatives: fx.relatives, warmthSuggestions: fx.warmth } }));
  await page.route("**/api/events", route => route.fulfill({ json: { events: fx.events } }));
  await page.route("**/api/gifts", route => route.fulfill({ json: { items: fx.gifts } }));
  await page.route("**/api/timeline/count", async route => {
    await gate;
    await route.fulfill({ json: { count: 18 } });
  });
  await page.clock.setFixedTime(FIXED_NOW);
  await page.goto("/home");
  const memoryCard = statsRegion(page).getByRole("link", { name: /Kỷ ức đã lưu/ });
  await expect(memoryCard.locator(".animate-pulse")).toBeVisible();
  await expect(memoryCard).not.toContainText("0");
  release();
  await expect(memoryCard).toContainText("18");
});

/* ------------------------------- US-07 ------------------------------- */

test("AC-07.1 FAB mở modal Ghi nhanh với backdrop 20%", async ({ page }) => {
  const fx = defaultFx();
  await openHome(page, fx);
  await page.getByRole("button", { name: "Ghi nhanh trong 15 giây" }).click();
  await expect(dialog(page)).toBeVisible();
  await expect(dialog(page).getByRole("heading", { name: "Ghi nhanh trong 15 giây" })).toBeVisible();
  await expect(page.locator("div.fixed.inset-0.bg-black\\/20")).toHaveCount(1);
});

test("AC-07.2 gửi form thành công: toast chuẩn, đóng modal, tăng count", async ({ page }) => {
  const fx = defaultFx();
  const posts: any[] = [];
  await mockApis(page, fx);
  await page.route("**/api/interactions", async route => {
    posts.push(route.request().postDataJSON());
    fx.timelineCount += 1;
    await route.fulfill({ status: 201, json: { interactionId: "int-1" } });
  });
  await page.clock.setFixedTime(FIXED_NOW);
  await page.goto("/home");
  await page.getByRole("button", { name: "Ghi nhanh trong 15 giây" }).click();
  const modal = dialog(page);
  await modal.locator("select").selectOption("rel-ma");
  await modal.getByRole("button", { name: "Cà phê", exact: true }).click();
  await modal.getByPlaceholder(/Vừa gọi điện/).fill("Minh Anh kể sắp chuyển sang công ty mới ở Cầu Giấy.");
  await modal.getByRole("button", { name: "Lưu lại" }).click();

  await expect.poll(() => posts.length).toBe(1);
  expect(posts[0]).toMatchObject({
    relativeId: "rel-ma",
    type: "Cà phê",
    note: "Minh Anh kể sắp chuyển sang công ty mới ở Cầu Giấy.",
  });
  const toast = page.getByRole("status").filter({ hasText: "Đã lưu kỷ niệm vào dòng thời gian" });
  await expect(toast).toBeVisible();
  await expect(toast).toContainText("Đã lưu kỷ niệm vào dòng thời gian ✨");
  await expect(dialog(page)).toHaveCount(0);
  await expect(statsRegion(page).getByRole("link", { name: /Kỷ ức đã lưu/ })).toContainText("19");
});

test("AC-07.3 chặn gửi khi thiếu nội dung/người thân, không gọi API", async ({ page }) => {
  const fx = defaultFx();
  const posts: any[] = [];
  await mockApis(page, fx);
  await page.route("**/api/interactions", route => {
    posts.push(route.request().postDataJSON());
    return route.fulfill({ status: 201, json: {} });
  });
  await page.clock.setFixedTime(FIXED_NOW);
  await page.goto("/home");
  await page.getByRole("button", { name: "Ghi nhanh trong 15 giây" }).click();
  const modal = dialog(page);
  await modal.locator("select").selectOption("");
  await modal.getByRole("button", { name: "Lưu lại" }).click();
  await expect(modal.getByRole("alert")).toContainText("Vui lòng chọn người thân.");

  await modal.locator("select").selectOption("rel-ma");
  await modal.getByRole("button", { name: "Lưu lại" }).click();
  await expect(modal.getByRole("alert")).toContainText("Vui lòng nhập nội dung ghi chú.");
  expect(posts.length).toBe(0);
});

test("AC-07.4 đóng modal bằng ESC/nút X và trả focus về FAB", async ({ page }) => {
  const fx = defaultFx();
  await openHome(page, fx);
  const fab = page.getByRole("button", { name: "Ghi nhanh trong 15 giây" });
  await fab.click();
  await expect(dialog(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toHaveCount(0);
  expect(await page.evaluate(() => document.activeElement?.getAttribute("aria-label"))).toBe(
    "Ghi nhanh trong 15 giây"
  );

  await fab.click();
  await expect(dialog(page)).toBeVisible();
  await dialog(page).getByRole("button", { name: "Đóng" }).click();
  await expect(dialog(page)).toHaveCount(0);
});

/* ------------------------------- US-09 ------------------------------- */

test("AC-09.1 desktop 1185px: sidebar 256px, 2 cột, dock ẩn", async ({ page }) => {
  const fx = defaultFx();
  await page.setViewportSize({ width: 1185, height: 800 });
  await openHome(page, fx);
  const sidebar = page.locator("aside").first();
  await expect(sidebar).toBeVisible();
  const box = await sidebar.boundingBox();
  expect(Math.round(box!.width)).toBe(256);
  await expect(page.locator(".glass.fixed.inset-x-3.bottom-3")).toBeHidden();

  const eventsBox = await eventRegion(page).boundingBox();
  const calBox = await calendarRegion(page).boundingBox();
  expect(eventsBox!.x).toBeLessThan(calBox!.x);
  expect(eventsBox!.width).toBeGreaterThan(calBox!.width);
});

test("AC-09.2 mobile 375px: sidebar ẩn, dock hiện, 1 cột đúng thứ tự, FAB cách đáy 88px", async ({ page }) => {
  const fx = defaultFx();
  await page.setViewportSize({ width: 375, height: 844 });
  await openHome(page, fx);
  await expect(page.locator("aside").first()).toBeHidden();

  const dock = page.locator('nav[aria-label="Điều hướng di động"]').first();
  await expect(dock).toBeVisible();

  const order = [
    page.getByRole("heading", { level: 1 }),
    nudgeRegion(page),
    eventRegion(page),
    statsRegion(page),
    warmthRegion(page),
    calendarRegion(page),
  ];
  const ys: number[] = [];
  for (const locator of order) ys.push((await locator.boundingBox())!.y);
  for (let i = 1; i < ys.length; i += 1) expect(ys[i]).toBeGreaterThan(ys[i - 1]);

  const fab = page.getByRole("button", { name: "Ghi nhanh trong 15 giây" });
  const fabBox = await fab.boundingBox();
  const gap = 844 - (fabBox!.y + fabBox!.height);
  expect(Math.round(gap)).toBe(88);
});

test("AC-09.3 bàn phím: FAB và ô ngày có outline focus, Enter kích hoạt", async ({ page }) => {
  const fx = defaultFx();
  await openHome(page, fx);
  const day3 = calendarRegion(page).getByRole("button", { name: "3", exact: true });
  await day3.focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(day3).toBeFocused();
  await expect
    .poll(() => day3.evaluate(el => getComputedStyle(el).outlineStyle))
    .not.toBe("none");
  await page.keyboard.press("Enter");
  await expect(eventRegion(page).getByRole("listitem")).toHaveCount(1);
});
