import { test, expect, type Page, type APIRequestContext, request as pwRequest } from "@playwright/test";
import { hash, argon2id } from "argon2";
import { randomUUID } from "node:crypto";
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools";
import { withUserContext } from "../../src/server/db/tenant";

/**
 * EVT-07-DIAG: reproduce "cannot add event" on the running production build.
 * Real SQL Server + real Next.js. No mocks. No implementation changes.
 */

const password = "evt7 diag pass 7";
const baseURL = process.env.PERF_BASE_URL || "http://localhost:3000";

const user = { id: randomUUID(), email: `evt7-diag-${randomUUID()}@example.test` };
const REL = { ba: randomUUID(), lan: randomUUID() };
const artifacts = join(process.cwd(), "tests", "qa", "artifacts");
mkdirSync(artifacts, { recursive: true });

type CaseLog = {
  case: string;
  input: Record<string, unknown>;
  posts: Array<{ request: unknown; status?: number; response?: unknown }>;
  console: string[];
  pageErrors: string[];
  validationMessage?: string;
  disabledAfterClick?: boolean;
  urlAfter?: string;
  errorText?: string;
  dbRows: unknown[];
  dbParticipants: number;
  eventCardVisible?: boolean | null;
  eventCardVisibleAfterReload?: boolean | null;
  timeFilterValue?: string | null;
  cardsTotal?: number | null;
  cardsTotalAfterReload?: number | null;
  screenshotBeforeReload?: string | null;
  screenshot?: string;
  note?: string;
};

const logs: CaseLog[] = [];

async function clearRateLimit() {
  const db = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
  try {
    await db.request().query("DELETE dbo.rateLimit");
  } finally {
    await db.close();
  }
}

async function seedUser() {
  const db = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
  try {
    const passwordHash = await hash(password, { type: argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
    await db
      .request()
      .input("id", user.id)
      .input("email", user.email)
      .input("name", "EVT7 QA Diag")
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
  } finally {
    await db.close();
  }
}

async function insertRelative(id: string, name: string, group: string) {
  await withUserContext(user.id, tx =>
    tx
      .request()
      .input("id", sql.UniqueIdentifier, id)
      .input("userId", user.id)
      .input("name", sql.NVarChar(255), name)
      .input("group", sql.NVarChar(255), group)
      .query(`INSERT dbo.Relatives (relative_id,user_id,full_name,relationship_group) VALUES (@id,@userId,@name,@group)`)
  );
}

async function wipeTenant() {
  await withUserContext(user.id, tx =>
    tx.request().input("userId", user.id).query(`
      DELETE FROM dbo.ConsentRecords WHERE user_id = @userId;
      DELETE FROM dbo.EventCompletions WHERE user_id = @userId;
      DELETE FROM dbo.InteractionNotes WHERE user_id = @userId;
      DELETE FROM dbo.UserGifts WHERE user_id = @userId;
      DELETE FROM dbo.EventParticipants WHERE user_id = @userId;
      DELETE FROM dbo.SchedulesEvents WHERE user_id = @userId;
      DELETE FROM dbo.UserEventTypes WHERE user_id = @userId;
      DELETE FROM dbo.UserReminderOffsets WHERE user_id = @userId;
      DELETE FROM dbo.RelativeTags WHERE user_id = @userId;
      DELETE FROM dbo.Relatives WHERE user_id = @userId;
      DELETE FROM dbo.UserSettings WHERE user_id = @userId;
    `)
  );
}

async function dbState(title: string) {
  return withUserContext(user.id, async tx => {
    const rows = await tx
      .request()
      .input("userId", user.id)
      .input("title", sql.NVarChar(255), title)
      .query(`
        SELECT CONVERT(varchar(36), event_id) AS eventId, title, event_type, CONVERT(varchar(36), event_type_id) AS eventTypeId,
               recurrence_type, CONVERT(varchar(10), event_date_solar, 23) AS solarDate,
               solar_month, solar_day, lunar_month, lunar_day, lunar_is_leap_month, location
        FROM dbo.SchedulesEvents WHERE user_id=@userId AND title=@title
      `);
    let participants = 0;
    if (rows.recordset.length) {
      const p = await tx.request().input("userId", user.id).input("eventId", rows.recordset[0].eventId)
        .query("SELECT COUNT(*) AS n FROM dbo.EventParticipants WHERE user_id=@userId AND event_id=@eventId");
      participants = Number(p.recordset[0].n);
    }
    return { rows: rows.recordset, participants };
  });
}

function safeRequest(body: unknown) {
  const b = (body || {}) as any;
  return {
    title: b.title,
    eventType: b.eventType,
    eventTypeId: b.eventTypeId,
    location: b.location,
    participantRelativeIds: b.participantRelativeIds,
    date: b.date,
  };
}

async function runCase(page: Page, opts: {
  name: string;
  title: string;
  typeLabel?: string;
  recurrence?: "SOLAR_ANNUAL" | "LUNAR_ANNUAL" | "ONE_TIME";
  solarMonth?: number;
  solarDay?: number;
  lunarMonth?: number;
  lunarDay?: number;
  solarDate?: string;
  participant?: boolean;
  location?: string;
  emptyTitle?: boolean;
  direct?: boolean;
}) {
  const consoleMsgs: string[] = [];
  const pageErrors: string[] = [];
  const posts: CaseLog["posts"] = [];

  const onConsole = (msg: any) => {
    if (msg.type() === "error") consoleMsgs.push(msg.text());
  };
  const onPageError = (err: Error) => pageErrors.push(err.message);
  const onRequest = (req: any) => {
    if (req.method() === "POST" && req.url().includes("/api/events")) {
      let parsed: unknown = req.postData();
      try { parsed = JSON.parse(req.postData() || "null"); } catch { /* keep raw */ }
      posts.push({ request: safeRequest(parsed) });
    }
  };
  const onResponse = async (res: any) => {
    if (res.request().method() === "POST" && res.url().includes("/api/events")) {
      const entry = posts.find(p => p.status === undefined);
      let body: unknown = null;
      try { body = await res.json(); } catch { body = "<non-json>"; }
      if (entry) { entry.status = res.status(); entry.response = body; }
      else posts.push({ request: "<unmatched>", status: res.status(), response: body });
    }
  };

  page.on("console", onConsole);
  page.on("pageerror", onPageError);
  page.on("request", onRequest);
  page.on("response", onResponse);

  if (opts.direct) {
    await page.goto("/events/new");
  } else {
    await page.goto("/events");
    await page.getByRole("button", { name: /Thêm sự kiện/ }).click();
    await expect(page.locator(".event-drawer-surface")).toBeVisible({ timeout: 10_000 });
    await expect(page).toHaveURL(/\/events\/new$/);
  }

  if (opts.title) await page.locator(".event-floating-field input").first().fill(opts.title);
  if (opts.typeLabel) await page.locator("#new-event-type").selectOption({ label: opts.typeLabel });
  if (opts.recurrence) await page.locator(".event-accordion-body select").first().selectOption(opts.recurrence);
  if (opts.recurrence === "SOLAR_ANNUAL") {
    const nums = page.locator(".event-accordion-body input[type=number]");
    await nums.nth(0).fill(String(opts.solarMonth ?? 1));
    await nums.nth(1).fill(String(opts.solarDay ?? 1));
  }
  if (opts.recurrence === "LUNAR_ANNUAL") {
    const nums = page.locator(".event-accordion-body input[type=number]");
    await nums.nth(0).fill(String(opts.lunarMonth ?? 1));
    await nums.nth(1).fill(String(opts.lunarDay ?? 1));
  }
  if (opts.recurrence === "ONE_TIME" && opts.solarDate) {
    await page.locator('.event-accordion-body input[type="date"]').fill(opts.solarDate);
  }
  if (opts.participant) await page.locator(".event-relative-tag").first().click();
  if (opts.location) await page.locator(".event-floating-field input").nth(1).fill(opts.location);

  const titleInput = page.locator(".event-floating-field input").first();
  const validationMessage = await titleInput.evaluate((el: HTMLInputElement) => el.validationMessage).catch(() => "");

  await page.getByRole("button", { name: /Lưu sự kiện/ }).click();
  await page.waitForTimeout(2500);
  console.log(`[evt07] ${opts.name}: clicked, url=${page.url()}, posts=${JSON.stringify(posts.map(p => p.status))}`);

  const urlAfter = page.url();
  console.log(`[evt07] ${opts.name}: url captured ${urlAfter}`);
  let errorText = "";
  try {
    // narrower: the red error block sits directly above the form
    const block = page.locator("form").locator("xpath=preceding-sibling::div[contains(@style,'ffebeb')]");
    if (await block.count()) errorText = (await block.first().innerText()).trim();
  } catch { /* ignore */ }
  console.log(`[evt07] ${opts.name}: error block checked`);
  const saveBtn = page.getByRole("button", { name: /Lưu sự kiện|Đang lưu/ });
  const disabledAfterClick = (await saveBtn.count()) ? await saveBtn.isDisabled().catch(() => false) : false;
  console.log(`[evt07] ${opts.name}: disabled checked`);

  const { rows, participants } = await dbState(opts.title);
  console.log(`[evt07] ${opts.name}: db checked rows=${rows.length}`);
  let eventCardVisible: boolean | null = null;
  let eventCardVisibleAfterReload: boolean | null = null;
  let timeFilterValue: string | null = null;
  let cardsTotal: number | null = null;
  let cardsTotalAfterReload: number | null = null;
  let screenshotBeforeReload: string | null = null;
  try {
    if (opts.title && urlAfter.endsWith("/events")) {
      screenshotBeforeReload = join(artifacts, `evt07-${opts.name}-before-reload.png`);
      await page.screenshot({ path: screenshotBeforeReload, fullPage: false, timeout: 10_000, animations: "disabled" })
        .catch((e: any) => pageErrors.push(`screenshot-before-reload: ${e?.message || e}`));
      await page.waitForLoadState("domcontentloaded");
      timeFilterValue = await page.locator("#event-time-filter").inputValue().catch(() => null);
      const card = page.locator("ul.occasion-list > li").filter({ hasText: opts.title }).first();
      eventCardVisible = await card.waitFor({ state: "visible", timeout: 6_000 }).then(() => true).catch(() => false);
      cardsTotal = await page.locator("ul.occasion-list > li").count();
      if (!eventCardVisible) {
        await page.reload();
        await page.waitForLoadState("domcontentloaded");
        eventCardVisibleAfterReload = await card.waitFor({ state: "visible", timeout: 8_000 }).then(() => true).catch(() => false);
        cardsTotalAfterReload = await page.locator("ul.occasion-list > li").count();
      }
    }
  } catch { /* ignore */ }
  const screenshot = join(artifacts, `evt07-${opts.name}.png`);
  try {
    await page.screenshot({ path: screenshot, fullPage: false, timeout: 10_000, animations: "disabled" });
    console.log(`[evt07] ${opts.name}: screenshot ok`);
  } catch (shotError: any) {
    pageErrors.push(`screenshot: ${shotError?.message || shotError}`);
    console.log(`[evt07] ${opts.name}: screenshot failed ${shotError?.message}`);
  }

  logs.push({
    case: opts.name,
    input: {
      title: opts.title,
      typeLabel: opts.typeLabel ?? "(default)",
      recurrence: opts.recurrence ?? "(default)",
      solarMonth: opts.solarMonth,
      solarDay: opts.solarDay,
      lunarMonth: opts.lunarMonth,
      lunarDay: opts.lunarDay,
      solarDate: opts.solarDate,
      participant: Boolean(opts.participant),
      location: opts.location,
      direct: Boolean(opts.direct),
      emptyTitle: Boolean(opts.emptyTitle),
    },
    posts,
    console: consoleMsgs,
    pageErrors,
    validationMessage,
    disabledAfterClick,
    urlAfter,
    errorText,
    dbRows: rows,
    dbParticipants: participants,
    eventCardVisible,
    eventCardVisibleAfterReload,
    timeFilterValue,
    cardsTotal,
    cardsTotalAfterReload,
    screenshotBeforeReload,
    screenshot,
  });

  page.off("console", onConsole);
  page.off("pageerror", onPageError);
  page.off("request", onRequest);
  page.off("response", onResponse);
}

function plusDays(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

test.describe("EVT-07 diagnostic", () => {
  test.use({ viewport: { width: 1185, height: 1000 } });
  test.setTimeout(90_000);

  let cookies: any[] = [];
  let customTypeId = "";

  test.beforeAll(async () => {
    await clearRateLimit();
    await seedUser();
    await insertRelative(REL.ba, "Ba", "Gia đình");
    await insertRelative(REL.lan, "Lan", "Bạn thân");

    await clearRateLimit();
    const ctx = await pwRequest.newContext({ baseURL });
    try {
      const signIn = await ctx.post("/api/auth/sign-in/email", { data: { email: user.email, password } });
      expect(signIn.status(), await signIn.text()).toBe(200);
      cookies = (await ctx.storageState()).cookies;
      const created = await ctx.post("/api/event-types", { data: { name: "Kỷ niệm riêng QA" } });
      expect(created.status(), await created.text()).toBe(201);
      customTypeId = (await created.json()).id;
    } finally {
      await ctx.dispose();
    }
  });

  test.afterAll(async () => {
    writeFileSync(join(artifacts, "evt07-diag.json"), JSON.stringify({ baseURL, customTypeId, logs }, null, 2), "utf8");
    // cleanup rows created by this diagnostic only
    await wipeTenant();
    const db = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
    try {
      await db.request().input("id", user.id).query(`
        DELETE dbo.account WHERE userId=@id;
        DELETE dbo.[user] WHERE id=@id;
      `);
    } finally {
      await db.close();
    }
  });

  test("empty title: click save (PO screenshot state)", async ({ page }) => {
    await page.context().addCookies(cookies);
    await runCase(page, { name: "empty-title-drawer", title: "", emptyTitle: true });
  });

  test("drawer + default type + SOLAR_ANNUAL 1/1 (PO choices) with real title", async ({ page }) => {
    await page.context().addCookies(cookies);
    await runCase(page, {
      name: "drawer-solar-annual",
      title: "QA DIAG Sinh nhật Ba 1/1",
      solarMonth: 1,
      solarDay: 1,
    });
  });

  test("title only: no date/type/participant changes", async ({ page }) => {
    await page.context().addCookies(cookies);
    await runCase(page, {
      name: "title-only",
      title: "QA DIAG chỉ nhập tên",
    });
  });

  test("direct /events/new + SOLAR_ANNUAL 1/1", async ({ page }) => {
    await page.context().addCookies(cookies);
    await runCase(page, {
      name: "direct-solar-annual",
      title: "QA DIAG direct 1/1",
      solarMonth: 1,
      solarDay: 1,
      direct: true,
    });
  });

  test("ONE_TIME future date", async ({ page }) => {
    await page.context().addCookies(cookies);
    await runCase(page, {
      name: "one-time",
      title: "QA DIAG một lần",
      recurrence: "ONE_TIME",
      solarDate: plusDays(20),
    });
  });

  test("LUNAR_ANNUAL 1/1", async ({ page }) => {
    await page.context().addCookies(cookies);
    await runCase(page, {
      name: "lunar-annual",
      title: "QA DIAG âm lịch 1/1",
      recurrence: "LUNAR_ANNUAL",
      lunarMonth: 1,
      lunarDay: 1,
    });
  });

  test("participant selected + location", async ({ page }) => {
    await page.context().addCookies(cookies);
    await runCase(page, {
      name: "participant",
      title: "QA DIAG có người liên quan",
      solarMonth: 3,
      solarDay: 15,
      participant: true,
      location: "Hà Nội",
    });
  });

  test("custom event type", async ({ page }) => {
    await page.context().addCookies(cookies);
    await runCase(page, {
      name: "custom-type",
      title: "QA DIAG loại tùy chỉnh",
      typeLabel: "Kỷ niệm riêng QA",
      solarMonth: 5,
      solarDay: 20,
    });
  });

  test("service reminders enabled (account setting)", async ({ page }) => {
    await withUserContext(user.id, async tx => {
      await tx.request().input("userId", user.id).query(`
        UPDATE dbo.UserSettings SET service_reminders_enabled=1, reminder_offsets_configured=0 WHERE user_id=@userId;
      `);
    });
    await page.context().addCookies(cookies);
    await runCase(page, {
      name: "reminders-enabled",
      title: "QA DIAG nhắc lịch bật",
      solarMonth: 7,
      solarDay: 7,
    });
  });

  test("duplicate title is allowed", async ({ page }) => {
    await page.context().addCookies(cookies);
    await runCase(page, { name: "duplicate-1", title: "QA DIAG trùng tên", solarMonth: 9, solarDay: 9 });
    await runCase(page, { name: "duplicate-2", title: "QA DIAG trùng tên", solarMonth: 9, solarDay: 9 });
  });

  test("API-only POST (bypass UI) with PO payload", async ({ request }) => {
    await clearRateLimit();
    const signIn = await request.post("/api/auth/sign-in/email", { data: { email: user.email, password } });
    expect(signIn.status()).toBe(200);
    const res = await request.post("/api/events", {
      data: {
        title: "QA DIAG API only 1/1",
        eventType: "BIRTHDAY",
        participantRelativeIds: [],
        date: { recurrenceType: "SOLAR_ANNUAL", solarMonth: 1, solarDay: 1 },
      },
    });
    const body = await res.text();
    const db = await dbState("QA DIAG API only 1/1");
    logs.push({
      case: "api-only",
      input: { title: "QA DIAG API only 1/1", eventType: "BIRTHDAY", date: { recurrenceType: "SOLAR_ANNUAL", solarMonth: 1, solarDay: 1 } },
      posts: [{ request: "sent", status: res.status(), response: body.slice(0, 1500) }],
      console: [],
      pageErrors: [],
      urlAfter: "n/a",
      dbRows: db.rows,
      dbParticipants: db.participants,
      screenshot: "n/a",
    });
    expect([201, 500, 400]).toContain(res.status());
  });
});
