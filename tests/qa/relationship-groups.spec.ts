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
 * QA runtime spec for TASK-RELATIONSHIP-GROUPS (gate RELGRP-05).
 * Fixture REL-QA-01 lives in the real local SQL Server; every UI assertion comes
 * from the running Next.js app and the real /api/relationship-groups endpoints.
 * Test titles start with the AC id they prove; extra API/security ids use R-API-*,
 * R-SEC-*, R-BND-*, R-REG-* exactly as in TEST-MATRIX-RELATIONSHIP-GROUPS.md.
 */

const password = "rel qa pass 6";
const baseURL = process.env.PERF_BASE_URL || "http://localhost:3000";

const userA = { id: randomUUID(), email: `rel-qa-a-${randomUUID()}@example.test` };
const userB = { id: randomUUID(), email: `rel-qa-b-${randomUUID()}@example.test` };
const userEmpty = { id: randomUUID(), email: `rel-qa-empty-${randomUUID()}@example.test` };
const userWarm = { id: randomUUID(), email: `rel-qa-warm-${randomUUID()}@example.test` };
const userDel = { id: randomUUID(), email: `rel-qa-del-${randomUUID()}@example.test` };

const G = {
  family: randomUUID(),
  romantic: randomUUID(),
  close: randomUUID(),
  friend: randomUUID(),
  teacher: randomUUID(),
  old: randomUUID(),
  // user B
  bFamily: randomUUID(),
  bFriend: randomUUID(),
  bFootball: randomUUID(),
  // warm fixture: renameable close friend + custom group literally named "Bạn thân"
  wFamily: randomUUID(),
  wRomantic: randomUUID(),
  wClose: randomUUID(),
  wFriend: randomUUID(),
  wCustomClose: randomUUID(),
};

const R = {
  ba: randomUUID(),
  me: randomUUID(),
  linh: randomUUID(),
  hanh: randomUUID(),
  binh: randomUUID(),
  warmClose: randomUUID(),
  warmCustom: randomUUID(),
};

type Session = Awaited<ReturnType<typeof pwRequest.newContext>>;

async function seedUser(user: { id: string; email: string }, name = "REL QA") {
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
  } finally {
    await db.close();
  }
}

async function insertGroup(userId: string, groupId: string, name: string, systemCode: string | null) {
  await withUserContext(userId, tx =>
    tx
      .request()
      .input("groupId", sql.UniqueIdentifier, groupId)
      .input("userId", userId)
      .input("name", sql.NVarChar(64), name)
      .input("code", sql.VarChar(32), systemCode)
      .query(`
        INSERT dbo.RelationshipGroups (group_id,user_id,name,system_code)
        VALUES (@groupId,@userId,@name,@code)
      `)
  );
}

type SeedRelative = {
  id: string;
  fullName: string;
  nickname?: string | null;
  groupId: string;
  groupName: string;
  note?: string | null;
  solar?: [number, number] | null;
  lastContactAt?: string | null;
  tags?: Array<{ type: "LIKE" | "TABOO"; text: string }>;
};

async function insertRelative(userId: string, r: SeedRelative) {
  await withUserContext(userId, async tx => {
    await tx
      .request()
      .input("relativeId", sql.UniqueIdentifier, r.id)
      .input("userId", userId)
      .input("fullName", sql.NVarChar(255), r.fullName)
      .input("nickname", sql.NVarChar(255), r.nickname ?? null)
      .input("groupId", sql.UniqueIdentifier, r.groupId)
      .input("groupName", sql.NVarChar(64), r.groupName)
      .input("note", sql.NVarChar(sql.MAX), r.note ?? null)
      .input("calendar", sql.VarChar(16), r.solar ? "SOLAR" : null)
      .input("solarMonth", sql.TinyInt, r.solar ? r.solar[1] : null)
      .input("solarDay", sql.TinyInt, r.solar ? r.solar[0] : null)
      .input("lastContactAt", sql.DateTime2(3), r.lastContactAt ? new Date(r.lastContactAt) : null)
      .query(`
        INSERT dbo.Relatives
          (relative_id,user_id,full_name,nickname,group_id,relationship_group,
           private_note,birthday_calendar,solar_month,solar_day,last_contact_at)
        VALUES
          (@relativeId,@userId,@fullName,@nickname,@groupId,@groupName,
           @note,@calendar,@solarMonth,@solarDay,@lastContactAt)
      `);
    for (const tag of r.tags ?? []) {
      await tx
        .request()
        .input("userId", userId)
        .input("relativeId", sql.UniqueIdentifier, r.id)
        .input("type", sql.VarChar(16), tag.type)
        .input("text", sql.NVarChar(128), tag.text)
        .input("normalized", sql.NVarChar(128), tag.text.toLowerCase())
        .query(`
          INSERT dbo.RelativeTags (user_id,relative_id,tag_type,tag_text,normalized_tag)
          VALUES (@userId,@relativeId,@type,@text,@normalized)
        `);
    }
  });
}

async function wipeTenant(userId: string) {
  await withUserContext(userId, tx =>
    tx.request().input("userId", userId).query(`
      DELETE FROM dbo.InteractionNotes WHERE user_id = @userId;
      DELETE FROM dbo.RelativeTags WHERE user_id = @userId;
      DELETE FROM dbo.Relatives WHERE user_id = @userId;
      DELETE FROM dbo.RelationshipGroups WHERE user_id = @userId;
    `)
  );
}

/** Canonical REL-QA-01 fixture; re-seeded before every mutating test. */
async function resetUserA() {
  await wipeTenant(userA.id);
  await insertGroup(userA.id, G.family, "Gia đình", "FAMILY");
  await insertGroup(userA.id, G.romantic, "Người thương", "ROMANTIC");
  await insertGroup(userA.id, G.close, "Bạn thân", "CLOSE_FRIEND");
  await insertGroup(userA.id, G.friend, "Bạn bè", "ACQUAINTANCE");
  await insertGroup(userA.id, G.teacher, "Thầy cô", null);
  await insertGroup(userA.id, G.old, "Dự án cũ", null);
  await insertRelative(userA.id, {
    id: R.ba,
    fullName: "Ba",
    nickname: "Ba",
    groupId: G.family,
    groupName: "Gia đình",
    note: "Ba thích cà phê rang xay và đọc sách.",
    solar: [18, 11],
    lastContactAt: "2026-10-21T03:00:00.000Z",
    tags: [{ type: "LIKE", text: "Cà phê rang xay" }],
  });
  await insertRelative(userA.id, {
    id: R.me,
    fullName: "Mẹ",
    groupId: G.family,
    groupName: "Gia đình",
  });
  await insertRelative(userA.id, {
    id: R.linh,
    fullName: "Linh",
    nickname: "Cún Bông",
    groupId: G.close,
    groupName: "Bạn thân",
    lastContactAt: "2026-09-20T03:00:00.000Z",
  });
  await insertRelative(userA.id, {
    id: R.hanh,
    fullName: "Cô Hạnh",
    nickname: "Cô giáo",
    groupId: G.teacher,
    groupName: "Thầy cô",
  });
}

async function seedB() {
  await wipeTenant(userB.id);
  await insertGroup(userB.id, G.bFamily, "Gia đình", "FAMILY");
  await insertGroup(userB.id, G.bFriend, "Bạn bè", "ACQUAINTANCE");
  await insertGroup(userB.id, G.bFootball, "Hội đá bóng", null);
  await insertRelative(userB.id, {
    id: R.binh,
    fullName: "Bình",
    groupId: G.bFootball,
    groupName: "Hội đá bóng",
  });
}

async function seedEmpty() {
  await wipeTenant(userEmpty.id);
  await insertGroup(userEmpty.id, randomUUID(), "Gia đình", "FAMILY");
  await insertGroup(userEmpty.id, randomUUID(), "Người thương", "ROMANTIC");
  await insertGroup(userEmpty.id, randomUUID(), "Bạn thân", "CLOSE_FRIEND");
  await insertGroup(userEmpty.id, randomUUID(), "Bạn bè", "ACQUAINTANCE");
}

async function seedWarm() {
  await wipeTenant(userWarm.id);
  await insertGroup(userWarm.id, G.wFamily, "Gia đình", "FAMILY");
  await insertGroup(userWarm.id, G.wRomantic, "Người thương", "ROMANTIC");
  await insertGroup(userWarm.id, G.wClose, "Tri kỷ", "CLOSE_FRIEND");
  await insertGroup(userWarm.id, G.wFriend, "Bạn bè", "ACQUAINTANCE");
  // Renamed-away default frees the literal name "Bạn thân" for a custom (systemCode = null) group.
  await insertGroup(userWarm.id, G.wCustomClose, "Bạn thân", null);
  await insertRelative(userWarm.id, {
    id: R.warmClose,
    fullName: "Lan",
    groupId: G.wClose,
    groupName: "Tri kỷ",
    lastContactAt: "2026-08-01T03:00:00.000Z",
  });
  await insertRelative(userWarm.id, {
    id: R.warmCustom,
    fullName: "Hoài",
    groupId: G.wCustomClose,
    groupName: "Bạn thân",
    lastContactAt: "2026-08-01T03:00:00.000Z",
  });
}

async function clearRateLimit() {
  const db = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
  try {
    await db.request().query("DELETE dbo.rateLimit");
  } finally {
    await db.close();
  }
}

async function sessionFor(user: { email: string }) {
  await clearRateLimit();
  const ctx = await pwRequest.newContext({ baseURL });
  try {
    const response = await ctx.post("/api/auth/sign-in/email", {
      data: { email: user.email, password },
    });
    expect(response.status(), `sign-in ${user.email}`).toBe(200);
    return (await ctx.storageState()).cookies;
  } finally {
    await ctx.dispose();
  }
}

let cookiesA: any[] = [];
let cookiesB: any[] = [];
let cookiesEmpty: any[] = [];

const RELATIVE_CARD = "div.cursor-pointer.rounded-2xl";
const cards = (page: Page) => page.locator(RELATIVE_CARD);
const card = (page: Page, name: string) =>
  page.locator(RELATIVE_CARD).filter({ hasText: name }).first();
const groupModal = (page: Page) =>
  page.locator("div.max-w-md").filter({ hasText: "Quản lý nhóm quan hệ" });
const detailName = (page: Page) => page.locator("h2").first();
const isBlurred = (locator: ReturnType<Page["locator"]>) =>
  locator.evaluate(el => getComputedStyle(el).filter.includes("blur"));

async function openRelationships(page: Page) {
  await page.goto("/relationships");
  await expect(page.getByRole("heading", { name: /Người Thương/ })).toBeVisible();
  await expect(cards(page)).toHaveCount(4);
  await page.waitForLoadState("networkidle");
}

test.beforeAll(async () => {
  const db = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
  try {
    await db.request().query("DELETE dbo.rateLimit");
  } finally {
    await db.close();
  }
  await seedUser(userA, "REL QA A");
  await seedUser(userB, "REL QA B");
  await seedUser(userEmpty, "REL QA Empty");
  await seedUser(userWarm, "REL QA Warm");
  await seedUser(userDel, "REL QA Delete");
  await resetUserA();
  await seedB();
  await seedEmpty();
  await seedWarm();
  await wipeTenant(userDel.id);
  await insertGroup(userDel.id, randomUUID(), "Nhom sap xoa", null);
  cookiesA = await sessionFor(userA);
  cookiesB = await sessionFor(userB);
  cookiesEmpty = await sessionFor(userEmpty);
});

test.afterAll(async () => {
  for (const user of [userA, userB, userEmpty, userWarm, userDel]) {
    try {
      await wipeTenant(user.id);
      await withUserContext(user.id, tx =>
        tx.request().input("id", user.id).query("DELETE FROM dbo.UserSettings WHERE user_id = @id")
      );
    } catch (error) {
      console.error("REL QA CRM cleanup failed", user.id, error);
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

/* ------------------------------- US-01 ------------------------------- */

test.describe("UI master-detail (REL-QA-01)", () => {
  test.use({ viewport: { width: 1185, height: 800 } });

  test.beforeEach(async ({ page }) => {
    await resetUserA();
    await page.context().addCookies(cookiesA);
  });

  test("AC-01.1 desktop 2 cột, chọn mặc định 'Ba' với avatar B", async ({ page }) => {
    await openRelationships(page);
    await expect(page.locator('[aria-label="4 người thân"]')).toHaveText("4");
    const names = await page
      .locator("div.cursor-pointer.rounded-2xl a.sensitive-content")
      .allInnerTexts();
    expect(names).toEqual(["Ba", "Cô Hạnh", "Linh", "Mẹ"]);
    expect(await card(page, "Ba").evaluate(el => el.className)).toContain("bg-primary-soft");
    await expect(detailName(page)).toContainText("Ba");
    await expect(page.locator("div.lg\\:col-span-7").getByText("Gia đình")).toBeVisible();
    await expect(
      page.locator("div.lg\\:col-span-7").locator("span.memoha-sensitive", { hasText: "B" }).first()
    ).toBeVisible();
  });

  test("AC-01.2 chọn 'Cô Hạnh' cập nhật chi tiết và trạng thái chọn", async ({ page }) => {
    await openRelationships(page);
    const before = await card(page, "Ba").evaluate(el => el.className);
    expect(before).toContain("bg-primary-soft");

    await card(page, "Cô Hạnh").locator("div.h-10.w-10").click();
    await expect(detailName(page)).toContainText("Cô Hạnh");
    await expect(detailName(page)).toHaveText(/Cô Hạnh\s*\(Cô giáo\)/);
    await expect(page.locator("div.lg\\:col-span-7").getByText("Thầy cô").first()).toBeVisible();
    await expect(card(page, "Cô Hạnh").locator("span.memoha-sensitive").first()).toHaveText("CH");
    expect(await card(page, "Ba").evaluate(el => getComputedStyle(el).backgroundColor)).not.toBe(
      await card(page, "Cô Hạnh").evaluate(el => getComputedStyle(el).backgroundColor)
    );
    expect(new URL(page.url()).pathname).toBe("/relationships");
  });

  test("AC-01.3 khung chi tiết hiển thị đủ trường của 'Ba'", async ({ page }) => {
    await openRelationships(page);
    await expect(detailName(page)).toHaveText(/Ba\s*\(Ba\)/);
    await expect(page.getByText("Ba thích cà phê rang xay và đọc sách.")).toBeVisible();
    await expect(page.getByText("Ngày 18 tháng 11 (Dương lịch)")).toBeVisible();
    await expect(page.getByText("+ Thêm mới")).toBeVisible();
    await expect(page.getByText("Chưa có điều kiêng kỵ nào.")).toBeVisible();
    await expect(page.getByText("Cà phê rang xay").first()).toBeVisible();
    await expect(page.getByText("Lần tương tác gần nhất:")).toBeVisible();
    await expect(page.getByText("21/10/2026")).toBeVisible();
    await expect(page.getByRole("button", { name: "Xóa hồ sơ" })).toBeVisible();
  });

  test("AC-01.4 mobile 375px drill-down và quay lại danh sách", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 844 });
    await page.goto("/relationships");
    await expect(cards(page)).toHaveCount(4);
    await expect(detailName(page)).toBeHidden();
    await card(page, "Linh").locator("div.h-10.w-10").click();
    await expect(detailName(page)).toContainText("Linh");
    await expect(page.getByRole("button", { name: "← Danh sách người thân" })).toBeVisible();
    await page.getByRole("button", { name: "← Danh sách người thân" }).click();
    await expect(cards(page)).toHaveCount(4);
    await expect(detailName(page)).toBeHidden();
  });

  test("AC-02.1 tìm 'hanh' lọc còn Cô Hạnh và chi tiết tự chuyển", async ({ page }) => {
    await openRelationships(page);
    await page.getByPlaceholder("Tìm người thương...").fill("hanh");
    await expect(cards(page)).toHaveCount(1);
    await expect(card(page, "Cô Hạnh")).toBeVisible();
    await expect(detailName(page)).toContainText("Cô Hạnh");
  });

  test("AC-02.2 tìm theo biệt danh 'cun' hiện Linh với phụ đề 'Bạn thân · Cún Bông'", async ({ page }) => {
    await openRelationships(page);
    await page.getByPlaceholder("Tìm người thương...").fill("cun");
    await expect(cards(page)).toHaveCount(1);
    await expect(card(page, "Linh")).toContainText("Bạn thân · Cún Bông");
  });

  test("AC-02.3 search empty state + xóa từ khóa khôi phục 4 người", async ({ page }) => {
    await openRelationships(page);
    await page.getByPlaceholder("Tìm người thương...").fill("XYZ123");
    await expect(page.getByText("Không tìm thấy người thân phù hợp với 'XYZ123'.")).toBeVisible();
    await expect(page.getByText("Chọn một người thân để xem chi tiết.")).toBeVisible();
    await page.getByPlaceholder("Tìm người thương...").fill("");
    await expect(cards(page)).toHaveCount(4);
  });

  test("AC-03.1 modal Nhóm quan hệ có đủ dòng, số người và form thêm", async ({ page }) => {
    await openRelationships(page);
    await page.getByRole("button", { name: "Nhóm quan hệ" }).click();
    const modal = groupModal(page);
    await expect(modal).toBeVisible();
    await expect(modal.getByText("Gia đình")).toBeVisible();
    await expect(modal.getByText("(2 người)")).toBeVisible();
    await expect(modal.getByRole("button", { name: "Chỉnh sửa nhóm Gia đình" })).toBeVisible();
    await expect(modal.getByRole("button", { name: "Xóa nhóm Gia đình" })).toBeVisible();
    await expect(modal.getByPlaceholder("Tên nhóm mới...")).toBeVisible();
    await expect(modal.getByRole("button", { name: "Thêm nhóm" })).toBeVisible();
  });

  test("AC-04.1 tạo nhóm 'Đồng nghiệp': 0 người, input trống, có trong dropdown", async ({ page }) => {
    await openRelationships(page);
    await page.getByRole("button", { name: "Nhóm quan hệ" }).click();
    const modal = groupModal(page);
    await modal.getByPlaceholder("Tên nhóm mới...").fill("Đồng nghiệp");
    await modal.getByRole("button", { name: "Thêm nhóm" }).click();
    await expect(page.getByText("Đã tạo nhóm 'Đồng nghiệp'.")).toBeVisible();
    await expect(modal.getByRole("button", { name: "Xóa nhóm Đồng nghiệp" })).toBeVisible();
    await expect(modal.getByPlaceholder("Tên nhóm mới...")).toHaveValue("");
    await expect(
      modal.locator("div").filter({ hasText: /^Đồng nghiệp\s*\(0 người\)$/ }).first()
    ).toBeVisible();
    await page.locator("div.max-w-md svg.lucide-x").first().click();
    await page.getByRole("button", { name: "+ Thêm người thân" }).click();
    await expect(page.locator("#relationshipGroup option", { hasText: "Đồng nghiệp" })).toHaveCount(1);
  });

  test("AC-04.2 chặn tạo nhóm rỗng/toàn khoảng trắng, không gửi request", async ({ page }) => {
    let posts = 0;
    page.on("request", r => {
      if (r.url().endsWith("/api/relationship-groups") && r.method() === "POST") posts += 1;
    });
    await openRelationships(page);
    await page.getByRole("button", { name: "Nhóm quan hệ" }).click();
    const modal = groupModal(page);
    await modal.getByRole("button", { name: "Thêm nhóm" }).click();
    await expect(modal.getByText("Tên nhóm không được để trống.")).toBeVisible();
    await modal.getByPlaceholder("Tên nhóm mới...").fill("   ");
    await modal.getByRole("button", { name: "Thêm nhóm" }).click();
    await expect(modal.getByText("Tên nhóm không được để trống.")).toBeVisible();
    expect(posts).toBe(0);
  });

  test("AC-04.3 chặn tạo nhóm trùng tên (case-insensitive)", async ({ page }) => {
    await openRelationships(page);
    await page.getByRole("button", { name: "Nhóm quan hệ" }).click();
    const modal = groupModal(page);
    await modal.getByPlaceholder("Tên nhóm mới...").fill("Đồng nghiệp");
    await modal.getByRole("button", { name: "Thêm nhóm" }).click();
    await expect(modal.getByRole("button", { name: "Xóa nhóm Đồng nghiệp" })).toBeVisible();

    for (const variant of ["đồng nghiệp", "ĐỒNG NGHIỆP"]) {
      await modal.getByPlaceholder("Tên nhóm mới...").fill(variant);
      await modal.getByRole("button", { name: "Thêm nhóm" }).click();
      await expect(modal.getByText(/Tên nhóm '.*' đã tồn tại\./i)).toBeVisible();
      await expect(modal.getByRole("button", { name: "Xóa nhóm Đồng nghiệp" })).toHaveCount(1);
    }
  });

  test("AC-04.4 giới hạn 64 ký tự trên ô nhập nhóm", async ({ page }) => {
    await openRelationships(page);
    await page.getByRole("button", { name: "Nhóm quan hệ" }).click();
    const input = groupModal(page).getByPlaceholder("Tên nhóm mới...");
    await expect(input).toHaveAttribute("maxlength", "64");
    await input.fill("x".repeat(70));
    await expect(input).toHaveValue("x".repeat(64));
  });

  test("AC-05.1 đổi tên 'Bạn thân' → 'Tri kỷ' giữ systemCode và cập nhật hồ sơ", async ({ page }) => {
    await openRelationships(page);
    await page.getByRole("button", { name: "Nhóm quan hệ" }).click();
    const modal = groupModal(page);
    await modal.getByRole("button", { name: "Chỉnh sửa nhóm Bạn thân" }).click();
    await modal.locator("input[maxlength='64']").first().fill("Tri kỷ");
    await modal.getByRole("button", { name: "Lưu" }).click();
    await expect(page.getByText("Đã đổi tên nhóm thành 'Tri kỷ'.")).toBeVisible();
    await expect(modal.getByRole("button", { name: "Xóa nhóm Tri kỷ" })).toBeVisible();
    await page.locator("div.max-w-md svg.lucide-x").first().click();
    await expect(card(page, "Linh")).toContainText("Tri kỷ · Cún Bông");
    await card(page, "Linh").locator("div.h-10.w-10").click();
    await expect(page.locator("div.lg\\:col-span-7").getByText("Tri kỷ").first()).toBeVisible();
  });

  test("AC-05.2 chặn đổi tên trùng nhóm khác, giữ tên cũ", async ({ page }) => {
    await openRelationships(page);
    await page.getByRole("button", { name: "Nhóm quan hệ" }).click();
    const modal = groupModal(page);
    await modal.getByRole("button", { name: "Chỉnh sửa nhóm Dự án cũ" }).click();
    await modal.locator("input[maxlength='64']").first().fill("gia đình");
    await modal.getByRole("button", { name: "Lưu" }).click();
    await expect(modal.getByText(/Tên nhóm '.*' đã tồn tại\./i)).toBeVisible();
    await modal.getByRole("button", { name: "Hủy" }).click();
    await expect(modal.getByRole("button", { name: "Xóa nhóm Dự án cũ" })).toBeVisible();
  });

  test("AC-05.3 hủy sửa tên nhóm giữ nguyên tên cũ", async ({ page }) => {
    let patches = 0;
    page.on("request", r => {
      if (r.url().includes("/api/relationship-groups/") && r.method() === "PATCH") patches += 1;
    });
    await openRelationships(page);
    await page.getByRole("button", { name: "Nhóm quan hệ" }).click();
    const modal = groupModal(page);
    await modal.getByRole("button", { name: "Chỉnh sửa nhóm Dự án cũ" }).click();
    await modal.locator("input[maxlength='64']").first().fill("Nhóm mới");
    await modal.getByRole("button", { name: "Hủy" }).click();
    await expect(modal.getByRole("button", { name: "Xóa nhóm Dự án cũ" })).toBeVisible();
    expect(patches).toBe(0);
  });

  test("AC-06.1 xóa nhóm tùy biến rỗng có confirm và toast", async ({ page }) => {
    await openRelationships(page);
    await page.getByRole("button", { name: "Nhóm quan hệ" }).click();
    const modal = groupModal(page);
    await modal.getByRole("button", { name: "Xóa nhóm Dự án cũ" }).click();
    await expect(modal.getByText("Bạn có chắc muốn xóa nhóm 'Dự án cũ'?")).toBeVisible();
    await modal.getByRole("button", { name: "Xác nhận xóa" }).click();
    await expect(page.getByText("Đã xóa nhóm 'Dự án cũ'.")).toBeVisible();
    await expect(modal.getByRole("button", { name: "Xóa nhóm Dự án cũ" })).toHaveCount(0);
  });

  test("AC-06.2 chặn xóa nhóm còn người, hồ sơ Ba/Mẹ nguyên vẹn", async ({ page, request }) => {
    let deletes = 0;
    page.on("request", r => {
      if (r.url().includes("/api/relationship-groups/") && r.method() === "DELETE") deletes += 1;
    });
    await openRelationships(page);
    await page.getByRole("button", { name: "Nhóm quan hệ" }).click();
    const modal = groupModal(page);
    await modal.getByRole("button", { name: "Xóa nhóm Gia đình" }).click();
    await expect(modal.getByText(/Không thể xóa nhóm đang có 2 người thân/)).toBeVisible();
    expect(deletes).toBe(0);
    await expect(modal.getByText("Bạn có chắc muốn xóa nhóm 'Gia đình'?")).toHaveCount(0);

    const response = await request.post("/api/auth/sign-in/email", {
      data: { email: userA.email, password },
    });
    expect(response.status()).toBe(200);
    const groups = await (await request.get("/api/relationship-groups")).json();
    expect(groups.items.find((g: any) => g.name === "Gia đình")?.relativesCount).toBe(2);
    const relatives = await (await request.get("/api/relatives")).json();
    expect(relatives.items.map((r: any) => r.fullName).sort()).toEqual(["Ba", "Cô Hạnh", "Linh", "Mẹ"]);
  });

  test("AC-06.3 xóa nhóm mặc định rỗng và không seed lại sau reload", async ({ page }) => {
    await openRelationships(page);
    await page.getByRole("button", { name: "Nhóm quan hệ" }).click();
    const modal = groupModal(page);
    await modal.getByRole("button", { name: "Xóa nhóm Bạn bè" }).click();
    await expect(modal.getByText("Bạn có chắc muốn xóa nhóm 'Bạn bè'?")).toBeVisible();
    await modal.getByRole("button", { name: "Xác nhận xóa" }).click();
    await expect(page.getByText("Đã xóa nhóm 'Bạn bè'.")).toBeVisible();
    await page.reload();
    await page.getByRole("button", { name: "Nhóm quan hệ" }).click();
    await expect(groupModal(page).getByRole("button", { name: "Xóa nhóm Bạn bè" })).toHaveCount(0);
  });

  test("AC-07.1 Privacy Shield làm mờ dữ liệu người thân, giữ rõ tên nhóm", async ({ page }) => {
    await page.context().addCookies([{ name: "memoha.quick-blur", value: "1", url: baseURL }]);
    await openRelationships(page);
    const firstName = card(page, "Ba").locator("a.sensitive-content");
    expect(await isBlurred(firstName)).toBe(true);
    expect(await isBlurred(card(page, "Ba").locator("span.memoha-sensitive").first())).toBe(true);
    expect(await isBlurred(detailName(page))).toBe(true);
    expect(await isBlurred(page.getByText("Ba thích cà phê rang xay và đọc sách."))).toBe(true);
    expect(await isBlurred(page.getByText("Ngày 18 tháng 11 (Dương lịch)"))).toBe(true);
    expect(
      await isBlurred(page.locator("span.memoha-sensitive", { hasText: "Cà phê rang xay" }).first())
    ).toBe(true);
    const groupLabel = page.locator("p.text-xs", { hasText: "Gia đình" }).first();
    expect(await isBlurred(groupLabel)).toBe(false);
    await expect(page.getByRole("button", { name: "Xóa hồ sơ" })).toBeVisible();
  });

  test("AC-07.2 tắt Privacy Shield khôi phục hiển thị rõ", async ({ page }) => {
    await page.context().addCookies([{ name: "memoha.quick-blur", value: "1", url: baseURL }]);
    await openRelationships(page);
    await expect(page.locator(".app-shell")).toHaveAttribute("data-privacy-shield", "true");
    await page.getByRole("button", { name: /Tắt Privacy Shield/ }).click();
    await expect(page.locator(".app-shell")).toHaveAttribute("data-privacy-shield", "false");
    expect(await isBlurred(detailName(page))).toBe(false);
    expect((await page.context().cookies()).find(c => c.name === "memoha.quick-blur")?.value).toBe("0");
  });

  test("AC-08.1 loading hiển thị skeleton 2 cột, không lỗi", async ({ page }) => {
    await page.route("**/api/relatives", async route => {
      await new Promise(resolve => setTimeout(resolve, 1500));
      await route.continue();
    });
    await page.goto("/relationships");
    await expect(page.locator("div.animate-pulse")).toHaveCount(5);
    await expect(page.getByText("Không thể tải danh sách người thân. Vui lòng kiểm tra kết nối.")).toHaveCount(0);
    await expect(cards(page).first()).toBeVisible({ timeout: 15000 });
  });

  test("AC-08.3 lỗi 500 hiện thông báo và 'Thử lại' tải lại được", async ({ page }) => {
    let calls = 0;
    await page.route("**/api/relatives", async route => {
      calls += 1;
      if (calls === 1) {
        await route.fulfill({ status: 500, json: { message: "boom" } });
        return;
      }
      await route.continue();
    });
    await page.goto("/relationships");
    await expect(
      page.getByText("Không thể tải danh sách người thân. Vui lòng kiểm tra kết nối.")
    ).toBeVisible();
    await page.getByRole("button", { name: "Thử lại" }).click();
    await expect(cards(page)).toHaveCount(4);
  });
});

test.describe("UI tenant isolation", () => {
  test("AC-03.2 user A không thấy nhóm của user B trong modal", async ({ browser }) => {
    const contextA = await browser.newContext({ baseURL, viewport: { width: 1185, height: 800 } });
    const contextB = await browser.newContext({ baseURL, viewport: { width: 1185, height: 800 } });
    try {
      await contextA.addCookies(cookiesA);
      await contextB.addCookies(cookiesB);
      const pageA = await contextA.newPage();
      await pageA.goto("/relationships");
      await pageA.getByRole("button", { name: "Nhóm quan hệ" }).click();
      const modalA = groupModal(pageA);
      await expect(modalA.getByText("Hội đá bóng")).toHaveCount(0);
      await expect(modalA.getByRole("button", { name: "Xóa nhóm Thầy cô" })).toBeVisible();

      const pageB = await contextB.newPage();
      await pageB.goto("/relationships");
      await pageB.getByRole("button", { name: "Nhóm quan hệ" }).click();
      const modalB = groupModal(pageB);
      await expect(modalB.getByRole("button", { name: "Xóa nhóm Hội đá bóng" })).toBeVisible();
      await expect(modalB.getByText("Thầy cô")).toHaveCount(0);
    } finally {
      await contextA.close();
      await contextB.close();
    }
  });
});

test.describe("UI empty account", () => {
  test.use({ viewport: { width: 1185, height: 800 } });

  test("AC-08.2 tài khoản mới: empty state + CTA + lời mời chi tiết", async ({ page }) => {
    await page.context().addCookies(cookiesEmpty);
    await page.goto("/relationships");
    await expect(page.getByText("Chưa có người thương nào trong khu vườn của bạn.")).toBeVisible();
    await expect(page.getByRole("button", { name: "+ Thêm người thương đầu tiên" })).toBeVisible();
    await expect(
      page.getByText("Chọn hoặc thêm người bạn thương để lưu giữ những điều quý giá.")
    ).toBeVisible();
  });
});

/* ------------------------------- API ------------------------------- */

async function signInA(request: APIRequestContext) {
  await clearRateLimit();
  const response = await request.post("/api/auth/sign-in/email", {
    data: { email: userA.email, password },
  });
  expect(response.status()).toBe(200);
}

test.describe("API /api/relationship-groups", () => {
  test.beforeEach(async () => {
    await resetUserA();
  });

  test("R-API-01/10 GET danh sách đúng hợp đồng và 401 khi chưa đăng nhập", async ({ request, playwright }) => {
    await signInA(request);
    const response = await request.get("/api/relationship-groups");
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(Object.keys(body.items[0]).sort()).toEqual(
      ["groupId", "isSystemDefault", "name", "relativesCount", "systemCode"].sort()
    );
    expect(body.items.map((g: any) => g.name)).toEqual([
      "Gia đình",
      "Người thương",
      "Bạn thân",
      "Bạn bè",
      "Dự án cũ",
      "Thầy cô",
    ]);
    expect(body.items.map((g: any) => g.relativesCount)).toEqual([2, 0, 1, 0, 0, 1]);
    expect(body.items.filter((g: any) => g.isSystemDefault)).toHaveLength(4);

    const anonymous = await playwright.request.newContext({ baseURL });
    try {
      const unauth = await anonymous.get("/api/relationship-groups");
      expect(unauth.status()).toBe(401);
    } finally {
      await anonymous.dispose();
    }
  });

  test("R-API-02/04 POST tạo nhóm hợp lệ, trim tên và chặn trùng", async ({ request }) => {
    await signInA(request);
    const created = await request.post("/api/relationship-groups", {
      data: { name: "  Đồng nghiệp  " },
    });
    expect(created.status()).toBe(201);
    const group = await created.json();
    expect(group).toMatchObject({
      name: "Đồng nghiệp",
      systemCode: null,
      isSystemDefault: false,
      relativesCount: 0,
    });

    for (const variant of ["Đồng nghiệp", "đồng nghiệp", "ĐỒNG NGHIỆP"]) {
      const dup = await request.post("/api/relationship-groups", { data: { name: variant } });
      expect(dup.status(), `duplicate "${variant}"`).toBe(409);
      expect((await dup.json()).code).toBe("GROUP_NAME_EXISTS");
    }
    const list = await (await request.get("/api/relationship-groups")).json();
    expect(list.items.filter((g: any) => g.name.toLowerCase() === "đồng nghiệp")).toHaveLength(1);
  });

  test("R-API-03/R-BND-01 biên tên nhóm: rỗng, space, 1/64/65 ký tự", async ({ request }) => {
    await signInA(request);
    for (const bad of ["", "   ", "x".repeat(65)]) {
      const res = await request.post("/api/relationship-groups", { data: { name: bad } });
      expect(res.status(), `reject name length ${bad.length}`).toBe(400);
    }
    const one = await request.post("/api/relationship-groups", { data: { name: "X" } });
    expect(one.status()).toBe(201);
    const max = await request.post("/api/relationship-groups", { data: { name: "y".repeat(64) } });
    expect(max.status()).toBe(201);
    expect((await max.json()).name).toHaveLength(64);
  });

  test("R-API-05/06 PATCH giữ systemCode, chặn trùng, 404 id lạ", async ({ request }) => {
    await signInA(request);
    const renamed = await request.patch(`/api/relationship-groups/${G.close}`, {
      data: { name: "Tri kỷ" },
    });
    expect(renamed.status()).toBe(200);
    const body = await renamed.json();
    expect(body).toMatchObject({
      name: "Tri kỷ",
      systemCode: "CLOSE_FRIEND",
      relativesCount: 1,
    });
    expect(String(body.groupId).toLowerCase()).toBe(G.close.toLowerCase());
    const relatives = await (await request.get("/api/relatives")).json();
    const linh = relatives.items.find((r: any) => r.fullName === "Linh");
    expect(linh.relationshipGroup).toBe("Tri kỷ");
    expect(linh.systemCode).toBe("CLOSE_FRIEND");
    expect(String(linh.groupId).toLowerCase()).toBe(G.close.toLowerCase());

    const dup = await request.patch(`/api/relationship-groups/${G.old}`, {
      data: { name: "gia đình" },
    });
    expect(dup.status()).toBe(409);
    expect((await dup.json()).code).toBe("GROUP_NAME_EXISTS");
    const after = await (await request.get("/api/relationship-groups")).json();
    expect(
      after.items.find((g: any) => String(g.groupId).toLowerCase() === G.old.toLowerCase()).name
    ).toBe("Dự án cũ");

    const missing = await request.patch(`/api/relationship-groups/${randomUUID()}`, {
      data: { name: "Không tồn tại" },
    });
    expect(missing.status()).toBe(404);
  });

  test("R-API-07/08/13 DELETE rỗng 204, xóa lặp 404, nhóm còn người 409 và giữ hồ sơ", async ({ request }) => {
    await signInA(request);
    const first = await request.delete(`/api/relationship-groups/${G.old}`);
    expect(first.status()).toBe(204);
    const again = await request.delete(`/api/relationship-groups/${G.old}`);
    expect(again.status()).toBe(404);

    const blocked = await request.delete(`/api/relationship-groups/${G.family}`);
    expect(blocked.status()).toBe(409);
    const blockedBody = await blocked.json();
    expect(blockedBody.code).toBe("GROUP_IN_USE");
    expect(blockedBody.message).toContain("Không thể xóa nhóm đang có người thân");
    const relatives = await (await request.get("/api/relatives")).json();
    expect(relatives.items).toHaveLength(4);
  });

  test("R-API-09/R-SEC-04/SEC-05 cross-tenant trả 404 và RLS chặn đọc chéo", async ({ request, playwright }) => {
    await signInA(request);
    const ctxB = await playwright.request.newContext({ baseURL });
    try {
      await clearRateLimit();
      const signInB = await ctxB.post("/api/auth/sign-in/email", {
        data: { email: userB.email, password },
      });
      expect(signInB.status()).toBe(200);

      const patch = await request.patch(`/api/relationship-groups/${G.bFootball}`, {
        data: { name: "Chiếm nhóm" },
      });
      expect(patch.status()).toBe(404);
      const del = await request.delete(`/api/relationship-groups/${G.bFootball}`);
      expect(del.status()).toBe(404);
      const listB = await (await ctxB.get("/api/relationship-groups")).json();
      expect(listB.items.map((g: any) => g.name).sort()).toEqual(
        ["Gia đình", "Hội đá bóng", "Bạn bè"].sort()
      );

      const leak = await request.get(`/api/relatives?groupId=${G.bFootball}`);
      expect(leak.status()).toBe(200);
      expect((await leak.json()).items).toHaveLength(0);

      const rls = await withUserContext(userB.id, tx =>
        tx.request().input("a", userA.id).query(
          "SELECT COUNT(1) AS c FROM dbo.RelationshipGroups WHERE user_id = @a"
        )
      );
      expect(rls.recordset[0].c).toBe(0);
    } finally {
      await ctxB.dispose();
    }
  });

  test("R-SEC-01/02 tên nhóm XSS/SQLi lưu literal, không 500, bảng còn nguyên", async ({ request }) => {
    await signInA(request);
    const xss = `<script>alert(1)</script>`;
    const sqli = `'; DROP TABLE RelationshipGroups;--`;
    for (const name of [xss, sqli]) {
      const res = await request.post("/api/relationship-groups", { data: { name } });
      expect(res.status(), `create ${name}`).toBe(201);
      expect((await res.json()).name).toBe(name);
    }
    const list = await (await request.get("/api/relationship-groups")).json();
    expect(list.items.some((g: any) => g.name === xss)).toBe(true);
    expect(list.items.some((g: any) => g.name === sqli)).toBe(true);
    const check = await withUserContext(userA.id, tx =>
      tx.request().query("SELECT COUNT(1) AS c FROM dbo.RelationshipGroups")
    );
    expect(check.recordset[0].c).toBeGreaterThanOrEqual(8);
  });

  test("R-API-15 GET /api/relatives/{id} và lọc theo nhóm vẫn chạy sau migration", async ({ request }) => {
    await signInA(request);
    const detail = await request.get(`/api/relatives/${R.ba}`);
    const detailBody = await detail.text();
    expect.soft(detail.status(), detailBody).toBe(200);

    const filtered = await request.get("/api/relatives?group=Gia%20%C4%91%C3%ACnh");
    const filteredBody = await filtered.text();
    expect.soft(filtered.status(), filteredBody).toBe(200);
    if (filtered.status() === 200) {
      expect((await filtered.json()).items).toHaveLength(2);
    }
  });

  test("R-API-14 không gán người thân vào nhóm của tenant khác", async ({ request }) => {
    await signInA(request);
    const res = await request.post("/api/relatives", {
      data: { fullName: "Kẻ lạ", groupId: G.bFootball },
    });
    expect([400, 404]).toContain(res.status());
    const relatives = await (await request.get("/api/relatives")).json();
    expect(relatives.items.map((r: any) => r.fullName)).not.toContain("Kẻ lạ");
  });
});

test.describe("Bổ sung RELGRP-05: copy, biên, tenant, export/delete", () => {
  test.beforeEach(async () => {
    await resetUserA();
    await seedEmpty();
  });

  test("R-API-15b dữ liệu legacy group_id NULL vẫn đọc được sau fix collation", async ({ request }) => {
    const legacyId = randomUUID();
    await withUserContext(userA.id, tx =>
      tx
        .request()
        .input("id", sql.UniqueIdentifier, legacyId)
        .input("userId", userA.id)
        .input("name", sql.NVarChar(255), "Bạn Legacy")
        .input("groupName", sql.NVarChar(64), "Bạn thân")
        .query(`
          INSERT dbo.Relatives (relative_id,user_id,full_name,nickname,group_id,relationship_group,last_contact_at)
          VALUES (@id,@userId,@name,N'Cún cũ',NULL,@groupName,'2026-08-15T03:00:00.000Z')
        `)
    );
    await signInA(request);
    const detail = await request.get(`/api/relatives/${legacyId}`);
    const body = await detail.text();
    expect(detail.status(), body).toBe(200);
    const parsed = JSON.parse(body);
    expect(parsed.relationshipGroup).toBe("Bạn thân");
    expect(parsed.systemCode).toBe("CLOSE_FRIEND");
    const dashboard = await (await request.get("/api/dashboard")).json();
    expect(dashboard.warmthSuggestions.map((r: any) => r.fullName)).toContain("Bạn Legacy");
  });

  test("R-COPY-01 AC-04.3/05.2 message dùng tên nhóm chuẩn hóa", async ({ request }) => {
    await signInA(request);
    await request.post("/api/relationship-groups", { data: { name: "Đồng nghiệp" } });
    const dup = await request.post("/api/relationship-groups", { data: { name: "đồng nghiệp" } });
    expect(dup.status()).toBe(409);
    expect((await dup.json()).message).toBe("Tên nhóm 'Đồng nghiệp' đã tồn tại.");

    const rename = await request.patch(`/api/relationship-groups/${G.old}`, {
      data: { name: "gia đình" },
    });
    expect(rename.status()).toBe(409);
    expect((await rename.json()).message).toBe("Tên nhóm 'Gia đình' đã tồn tại.");
  });

  test("R-COPY-02 AC-06.2 câu cảnh báo khớp literal AC", async ({ page }) => {
    await page.context().addCookies(cookiesA);
    await page.goto("/relationships");
    await expect(cards(page)).toHaveCount(4);
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "Nhóm quan hệ" }).click();
    await groupModal(page).getByRole("button", { name: "Xóa nhóm Gia đình" }).click();
    const expected =
      "Không thể xóa nhóm đang có 2 người thân. Vui lòng chuyển những người này sang nhóm khác trước khi xóa.";
    const warning = groupModal(page).getByText(/Không thể xóa nhóm/).last();
    await expect.soft(warning, `AC-06.2 literal: ${expected}`).toHaveText(expected);
  });

  test("R-REG-06 deep link /relationships/{id} mở đúng hồ sơ sau fix collation", async ({ page }) => {
    await page.context().addCookies(cookiesA);
    const response = await page.goto(`/relationships/${R.hanh}`);
    expect(response?.status()).toBe(200);
    await expect(page.getByText("Cô Hạnh").first()).toBeVisible();
    await expect(page.getByText(/Cô giáo/).first()).toBeVisible();
  });

  test("R-BND-02 tên khác dấu được phép tạo (ghi nhận hành vi)", async ({ request }) => {
    await signInA(request);
    await request.post("/api/relationship-groups", { data: { name: "Đồng nghiệp" } });
    const accentVariant = await request.post("/api/relationship-groups", { data: { name: "Dong nghiep" } });
    expect([201, 409]).toContain(accentVariant.status());
    const list = await (await request.get("/api/relationship-groups")).json();
    const names = list.items.map((g: any) => g.name);
    console.log("R-BND-02 accent variant status", accentVariant.status(), "names", JSON.stringify(names));
  });

  test("R-BND-04 user 0 nhóm: modal hướng dẫn + form relative cảnh báo, không crash", async ({ page }) => {
    await page.context().addCookies(cookiesEmpty);
    const groups = await (await page.request.get("/api/relationship-groups")).json();
    for (const g of groups.items) {
      expect((await page.request.delete(`/api/relationship-groups/${g.groupId}`)).status()).toBe(204);
    }
    await page.goto("/relationships");
    await expect(page.getByText("Chưa có người thương nào trong khu vườn của bạn.")).toBeVisible();
    await page.getByRole("button", { name: "Nhóm quan hệ" }).click();
    await expect(groupModal(page).getByText("Chưa có nhóm nào. Vui lòng tạo nhóm mới dưới đây.")).toBeVisible();
    await page.locator("div.max-w-md svg.lucide-x").first().click();
    await page.getByRole("button", { name: "+ Thêm người thân" }).click();
    await expect(page.getByText("Bạn chưa có nhóm quan hệ nào. Vui lòng tạo ít nhất một nhóm trước.")).toBeVisible();
  });

  test("R-BND-06 ô tìm kiếm chịu được 1 ký tự, space, emoji, 200 ký tự", async ({ page }) => {
    await page.context().addCookies(cookiesA);
    await page.goto("/relationships");
    await expect(cards(page)).toHaveCount(4);
    const input = page.getByPlaceholder("Tìm người thương...");
    for (const query of ["b", "   ", "🌿", "x".repeat(200)]) {
      await input.fill(query);
      await expect(page.getByPlaceholder("Tìm người thương...")).toHaveValue(query);
    }
    await input.fill("");
    await expect(cards(page)).toHaveCount(4);
  });

  test("R-API-11 tên Unicode/emoji lưu đúng, control char không gây 500", async ({ request }) => {
    await signInA(request);
    const unicode = "Nhóm 🌿 Đồng nghiệp";
    const created = await request.post("/api/relationship-groups", { data: { name: unicode } });
    expect(created.status()).toBe(201);
    expect((await created.json()).name).toBe(unicode);
    const control = await request.post("/api/relationship-groups", {
      data: { name: "Nhóm\u0007lỗi" },
    });
    expect(control.status()).not.toBe(500);
    const list = await (await request.get("/api/relationship-groups")).json();
    expect(list.items.some((g: any) => g.name === unicode)).toBe(true);
  });

  test("R-API-12 hai POST cùng tên đồng thời chỉ tạo 1 nhóm", async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL });
    try {
      await clearRateLimit();
      const login = await ctx.post("/api/auth/sign-in/email", {
        data: { email: userA.email, password },
      });
      expect(login.status()).toBe(200);
      const name = `Song song ${Date.now()}`;
      const [r1, r2] = await Promise.all([
        ctx.post("/api/relationship-groups", { data: { name } }),
        ctx.post("/api/relationship-groups", { data: { name } }),
      ]);
      const statuses = [r1.status(), r2.status()].sort();
      console.log(
        "R-API-12",
        statuses.join("/"),
        JSON.stringify(await r1.text()).slice(0, 120),
        JSON.stringify(await r2.text()).slice(0, 120)
      );
      expect(statuses).toEqual([201, 409]);
      const list = await (await ctx.get("/api/relationship-groups")).json();
      expect(list.items.filter((g: any) => g.name === name)).toHaveLength(1);
    } finally {
      await ctx.dispose();
    }
  });

  test("R-RWD-02 modal nhóm vừa 320px và 375px, không tràn ngang", async ({ page }) => {
    await page.context().addCookies(cookiesA);
    for (const size of [
      { width: 320, height: 640 },
      { width: 375, height: 844 },
    ]) {
      await page.setViewportSize(size);
      await page.goto("/relationships");
      await page.getByRole("button", { name: "Nhóm quan hệ" }).click();
      const box = await groupModal(page).boundingBox();
      expect(box, `modal box at ${size.width}`).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(size.width + 1);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      expect(overflow, `horizontal overflow at ${size.width}`).toBeLessThanOrEqual(1);
    }
  });

  test("R-PRV-01 Privacy Shield giữ nguyên khi điều hướng sang /home", async ({ page }) => {
    await page.context().addCookies(cookiesA);
    await page.goto("/relationships");
    await page.getByRole("button", { name: /Bật Privacy Shield/ }).click();
    await expect(page.locator(".app-shell")).toHaveAttribute("data-privacy-shield", "true");
    await page.goto("/home");
    await expect(page.locator(".app-shell")).toHaveAttribute("data-privacy-shield", "true");
    expect((await page.context().cookies()).find(c => c.name === "memoha.quick-blur")?.value).toBe("1");
  });

  test("R-REG-07 export tài khoản có bảng relationshipGroups", async ({ request }) => {
    await signInA(request);
    const exportRes = await request.get("/api/account/export?format=json");
    expect(exportRes.status()).toBe(200);
    const body = await exportRes.json();
    expect.soft(Object.keys(body), "export phải có relationshipGroups").toContain("relationshipGroups");
    expect(body.relationshipGroups?.length).toBe(6);
    expect(body.relatives?.length).toBe(4);

    const csvRes = await request.get("/api/account/export?format=csv&table=relationshipGroups");
    expect(csvRes.status()).toBe(200);
    const csv = await csvRes.text();
    expect(csv).toContain("group_id");
    expect(csv).toContain("system_code");
    expect(csv.split(/\r?\n/).filter(Boolean).length).toBeGreaterThanOrEqual(7);
  });

  test("R-REG-08/R-SEC-06 xóa tài khoản có nhóm không ảnh hưởng tenant khác", async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL });
    try {
      await clearRateLimit();
      const login = await ctx.post("/api/auth/sign-in/email", {
        data: { email: userDel.email, password },
      });
      expect(login.status()).toBe(200);
      const before = await (await ctx.get("/api/relationship-groups")).json();
      expect(before.items).toHaveLength(1);

      const del = await ctx.post("/api/account/delete");
      expect([200, 202]).toContain(del.status());

      const after = await ctx.get("/api/relationship-groups");
      expect([401, 403]).toContain(after.status());

      const admin = await new sql.ConnectionPool(
        databaseConfig(process.env.MIGRATION_DATABASE_URL!)
      ).connect();
      try {
        const rows = await admin
          .request()
          .input("id", userDel.id)
          .query("SELECT COUNT(1) AS c FROM dbo.RelationshipGroups WHERE user_id = @id");
        expect(rows.recordset[0].c).toBe(0);
        const users = await admin
          .request()
          .input("id", userDel.id)
          .query("SELECT COUNT(1) AS c FROM dbo.[user] WHERE id = @id");
        expect(users.recordset[0].c).toBe(0);
      } finally {
        await admin.close();
      }
    } finally {
      await ctx.dispose();
    }
    const probe = await playwright.request.newContext({ baseURL });
    try {
      await clearRateLimit();
      const loginA = await probe.post("/api/auth/sign-in/email", {
        data: { email: userA.email, password },
      });
      expect(loginA.status()).toBe(200);
      const groupsA = await (await probe.get("/api/relationship-groups")).json();
      expect(groupsA.items).toHaveLength(6);
    } finally {
      await probe.dispose();
    }
  });
});

test.describe("Regression: Warmth theo systemCode", () => {
  test("R-REG-01 rename CLOSE_FRIEND → 'Tri kỷ' vẫn gợi ý Warmth", async ({ request }) => {
    await resetUserA();
    await signInA(request);
    await request.patch(`/api/relationship-groups/${G.close}`, { data: { name: "Tri kỷ" } });
    const dashboard = await (await request.get("/api/dashboard")).json();
    const names = dashboard.warmthSuggestions.map((r: any) => r.fullName);
    expect(names).toContain("Linh");
  });

  test("R-REG-02 xóa nhóm CLOSE_FRIEND rỗng thì không còn gợi ý Warmth", async ({ request }) => {
    await resetUserA();
    await signInA(request);
    expect((await request.delete(`/api/relatives/${R.linh}`)).status()).toBe(200);
    expect((await request.delete(`/api/relationship-groups/${G.close}`)).status()).toBe(204);
    const dashboard = await request.get("/api/dashboard");
    expect(dashboard.status()).toBe(200);
    expect((await dashboard.json()).warmthSuggestions).toEqual([]);
  });

  test("R-REG-01b nhóm custom tên 'Bạn thân' (systemCode=null) KHÔNG được gợi ý Warmth", async ({
    playwright,
  }) => {
    const ctx = await playwright.request.newContext({ baseURL });
    try {
      await clearRateLimit();
      const sign = await ctx.post("/api/auth/sign-in/email", {
        data: { email: userWarm.email, password },
      });
      expect(sign.status()).toBe(200);
      const dashboard = await (await ctx.get("/api/dashboard")).json();
      const names = dashboard.warmthSuggestions.map((r: any) => r.fullName);
      expect(names, "Lan (CLOSE_FRIEND) phải có, Hoài (custom null) phải không có").toContain("Lan");
      expect(names).not.toContain("Hoài");
    } finally {
      await ctx.dispose();
    }
  });
});
