import { expect, test, type Browser, type BrowserContext, type Locator, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { lstat, rm } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { hash, argon2id } from "argon2";
import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools.ts";
import { getAuth } from "../../src/server/auth/auth.ts";
import { withUserContext } from "../../src/server/db/tenant.ts";
import { uploadDirectory, uploadsRoot } from "../../src/server/uploads/storage.ts";

type FixtureUser = { id: string; email: string; name: string; status: "PENDING_CONSENT" | "DISABLED"; role: "USER" | "CATALOG_ADMIN" };
type AdminUserList = {
  items: Array<{ id: string; name: string; email: string; appRole: string; accountStatus: string }>;
  currentAdminId: string;
  pagination: { page: number; limit: number; totalItems: number; totalPages: number };
};

const qaDatabase = "memoha_qa_sprint05_974ffb8ee3";
const adminId = "761457f6-bb0e-4452-bc85-0f0db4f2ba39";
const ordinaryUserId = "031c180a-35a9-40ca-8e28-25f7a3daea31";
const adminEmail = process.env.QA_ADMIN_EMAIL || "qa.sprint05.20261105@example.test";
let adminPassword = "";
const baseURL = "http://localhost:3000";
const runId = randomUUID().slice(0, 8);
const userPassword = `S04-${randomUUID()}-Aa1!`;
const fixtureUsers: FixtureUser[] = Array.from({ length: 12 }, (_, i) => ({
  id: randomUUID(),
  email: `qa-sprint04-${runId}-${i + 1}@example.test`,
  name: i === 0 ? `Nguyễn Hoàng QA ${runId}` : `QA Sprint04 ${runId} ${i + 1}`,
  status: "PENDING_CONSENT",
  role: i === 11 ? "CATALOG_ADMIN" : "USER",
}));

let adminContext: BrowserContext | undefined;
let adminPage: Page | undefined;
let fixtureUploadDirsWereAbsent = false;
let feedbackTitle = `S04 feedback ${runId}`;
let feedbackId: string | undefined;

function assertFixtureUploadDirectoriesAreNew() {
  const root = resolve(uploadsRoot());
  const fixtureIds = [adminId, ordinaryUserId, ...fixtureUsers.map(user => user.id)];
  for (const userId of fixtureIds) {
    const directory = resolve(uploadDirectory(userId));
    if (!directory.startsWith(`${root}${sep}`)) throw new Error("Refused upload QA: fixture directory escaped the configured uploads root.");
    if (existsSync(directory)) throw new Error("Refused upload QA: a QA fixture already has an uploads directory; preserve it and isolate the storage root first.");
  }
  fixtureUploadDirsWereAbsent = true;
}

async function removeNewFixtureUploadDirectories() {
  if (!fixtureUploadDirsWereAbsent) return;
  const root = resolve(uploadsRoot());
  for (const user of fixtureUsers) {
    const directory = resolve(uploadDirectory(user.id));
    if (!directory.startsWith(`${root}${sep}`)) throw new Error("Refused upload cleanup: fixture directory escaped the configured uploads root.");
    try {
      const stat = await lstat(directory);
      if (stat.isSymbolicLink() || !stat.isDirectory()) throw new Error("Refused upload cleanup: fixture path is not a regular directory.");
      await rm(directory, { recursive: true, force: false });
    } catch (error) {
      if (!error || typeof error !== "object" || !("code" in error) || error.code !== "ENOENT") throw error;
    }
  }
}

async function login(page: Page, email: string, password: string) {
  const auth = getAuth();
  const response = await auth.api.signInEmail({ body: { email, password }, asResponse: true });
  if (!response.ok) throw new Error(`In-process Better Auth sign-in failed for ${email}: HTTP ${response.status}`);
  const setCookie = response.headers.getSetCookie().find(value => /(?:__Secure-)?better-auth\.session_token=/i.test(value.split(";", 1)[0]));
  if (!setCookie) throw new Error("In-process Better Auth sign-in did not issue a session cookie.");
  const cookiePair = setCookie.split(";", 1)[0];
  const separator = cookiePair.indexOf("=");
  if (separator < 1) throw new Error("Better Auth session cookie is malformed.");
  const cookieName = cookiePair.slice(0, separator);
  const cookieValue = cookiePair.slice(separator + 1);
  const internalSession = await auth.api.getSession({ headers: new Headers({ cookie: cookiePair }), query: { disableCookieCache: true } });
  if (!internalSession?.user || internalSession.user.email !== email || !internalSession.user.emailVerified || internalSession.user.account_status !== "ACTIVE") {
    throw new Error(`In-process session identity/state check failed for ${email}.`);
  }
  await page.context().addCookies([{
    name: cookieName,
    value: cookieValue,
    url: baseURL,
    httpOnly: true,
    secure: /;\s*secure(?:;|$)/i.test(setCookie),
    sameSite: "Lax",
  }]);
  const liveSessionResponse = await page.request.get("/api/auth/get-session");
  if (!liveSessionResponse.ok()) throw new Error(`Port-3000 session verification failed: HTTP ${liveSessionResponse.status()}`);
  const liveSession = await liveSessionResponse.json() as { user?: { id?: string; email?: string; emailVerified?: boolean; account_status?: string } } | null;
  if (!liveSession?.user || liveSession.user.id !== internalSession.user.id || liveSession.user.email !== email ||
      !liveSession.user.emailVerified || liveSession.user.account_status !== "ACTIVE") {
    throw new Error(`Port-3000 did not accept the expected active session for ${email}.`);
  }
}

async function grantSyntheticFixtureConsent(userId: string, email: string, password: string) {
  const response = await getAuth().api.signInEmail({ body: { email, password }, asResponse: true });
  if (!response.ok) throw new Error(`Internal Better Auth sign-in for consent setup failed: HTTP ${response.status}`);
  const setCookie = response.headers.getSetCookie().find(value => /(?:__Secure-)?better-auth\.session_token=/i.test(value.split(";", 1)[0]));
  if (!setCookie) throw new Error("Consent setup sign-in did not issue a session cookie.");
  const cookiePair = setCookie.split(";", 1)[0];
  const consentResponse = await fetch(`${baseURL}/api/onboarding/consent`, {
    method: "POST",
    headers: { cookie: cookiePair, "content-type": "application/json", origin: baseURL },
    body: JSON.stringify({ purpose: "TERMS_AND_PRIVACY", policyVersion: "v1.0", accepted: true }),
  });
  if (!consentResponse.ok) throw new Error(`Official QA onboarding consent endpoint failed: HTTP ${consentResponse.status}`);
  const session = await getAuth().api.getSession({ headers: new Headers({ cookie: cookiePair }), query: { disableCookieCache: true } });
  if (!session?.user || session.user.id !== userId || session.user.email !== email) {
    throw new Error(`Official onboarding consent session identity mismatch (expected fixture ${userId}; got ${session?.user ? session.user.id : "no session"}).`);
  }
  const authPool = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
  let accountStatus: string | undefined;
  try {
    accountStatus = (await authPool.request()
      .input("id", sql.NVarChar(36), userId)
      .query<{ account_status: string }>("SELECT account_status FROM dbo.[user] WHERE id=@id"))
      .recordset[0]?.account_status;
  } finally {
    await authPool.close();
  }
  if (accountStatus !== "ACTIVE") {
    throw new Error(`Official onboarding consent returned HTTP ${consentResponse.status} but fixture DB state is ${accountStatus ?? "missing"}; expected ACTIVE.`);
  }
  const consent = await withUserContext(userId, async tx => (await tx.request()
    .input("id", sql.VarChar(36), userId)
    .query<{ count: number }>("SELECT COUNT(*) AS count FROM dbo.ConsentRecords WHERE user_id=@id AND purpose='TERMS_AND_PRIVACY' AND policy_version='v1.0' AND status='GRANTED'"))
    .recordset[0].count);
  if (consent < 1) throw new Error("Official QA onboarding consent was not visible under the fixture tenant context.");
}

async function verifyQaDatabase() {
  if (process.env.QA_SPRINT04_DISPOSABLE_DB !== "1") {
    throw new Error("Set QA_SPRINT04_DISPOSABLE_DB=1 only for an isolated QA database; this suite creates and deletes test accounts.");
  }
  const variables = ["AUTH_DATABASE_URL", "CRM_DATABASE_URL", "WORKER_DATABASE_URL", "CATALOG_DATABASE_URL", "MIGRATION_DATABASE_URL"] as const;
  for (const name of variables) {
    const connectionString = process.env[name];
    if (!connectionString) throw new Error(`${name} is required for isolated QA verification.`);
    const pool = await new sql.ConnectionPool(databaseConfig(connectionString)).connect();
    try {
      const identity = (await pool.request().query<{ databaseName: string; databaseId: number }>("SELECT DB_NAME() AS databaseName, DB_ID() AS databaseId")).recordset[0];
      if (identity.databaseName !== qaDatabase || identity.databaseId !== 9) throw new Error(`Refused: ${name} is not connected to QA DB_ID 9.`);
    } finally {
      await pool.close();
    }
  }

  const migrationUrl = new URL(process.env.MIGRATION_DATABASE_URL!);
  migrationUrl.pathname = "/master";
  const master = await new sql.ConnectionPool(databaseConfig(migrationUrl.toString())).connect();
  try {
    const databases = (await master.request().query<{ name: string; databaseId: number; state: string }>(
      "SELECT name,database_id AS databaseId,state_desc AS state FROM sys.databases WHERE name IN (N'memoha',N'memoha_qa_sprint05_974ffb8ee3')",
    )).recordset;
    if (!databases.some(row => row.name === "memoha" && row.databaseId === 8 && row.state === "ONLINE") ||
        !databases.some(row => row.name === qaDatabase && row.databaseId === 9 && row.state === "ONLINE")) {
      throw new Error("Refused: the main/QA database identity changed.");
    }
  } finally {
    await master.close();
  }

  const authPool = await new sql.ConnectionPool(databaseConfig(process.env.MIGRATION_DATABASE_URL!)).connect();
  try {
    const users = (await authPool.request().query<{
      id: string; email: string; emailVerified: boolean; account_status: string; app_role: string;
    }>(`
      SELECT u.id,u.email,u.emailVerified,u.account_status,u.app_role
      FROM dbo.[user] u
      ORDER BY u.email
    `)).recordset;
    if (users.length !== 2 || users.some(user => !user.email.endsWith("@example.test"))) throw new Error("Refused: QA DB contains unexpected users.");
    const admin = users.find(user => user.id === adminId && user.email === adminEmail);
    const ordinaryUser = users.find(user => user.email === "qa.sprint05.user.20261105@example.test");
    if (!admin || !ordinaryUser || !admin.emailVerified || admin.account_status !== "ACTIVE" || admin.app_role !== "CATALOG_ADMIN" ||
        !ordinaryUser.emailVerified || ordinaryUser.account_status !== "ACTIVE" || ordinaryUser.app_role !== "USER") {
      throw new Error("Refused: the Admin and USER fixture identities/roles are not ready.");
    }
    const adminConsentCount = await withUserContext(admin.id, async tx => (await tx.request()
      .input("id", sql.VarChar(36), admin.id)
      .query<{ count: number }>("SELECT COUNT(*) AS count FROM dbo.ConsentRecords WHERE user_id=@id AND purpose='TERMS_AND_PRIVACY' AND policy_version='v1.0' AND status='GRANTED'"))
      .recordset[0].count);
    const userConsentCount = await withUserContext(ordinaryUser.id, async tx => (await tx.request()
      .input("id", sql.VarChar(36), ordinaryUser.id)
      .query<{ count: number }>("SELECT COUNT(*) AS count FROM dbo.ConsentRecords WHERE user_id=@id AND purpose='TERMS_AND_PRIVACY' AND policy_version='v1.0' AND status='GRANTED'"))
      .recordset[0].count);
    if (adminConsentCount < 1) throw new Error("Refused: the Admin fixture has no granted consent visible under its tenant context.");
    if (userConsentCount < 1) throw new Error("Refused: the USER fixture has no granted consent visible under its tenant context.");
  } finally {
    await authPool.close();
  }

  const health = await fetch(`${baseURL}/api/health`);
  const servedBuild = (await (await import("node:fs/promises")).readFile(new URL("../../.next/BUILD_ID", import.meta.url), "utf8")).trim();
  if (health.status !== 200 || !servedBuild) throw new Error("Refused: port 3000 health or local build ID is unavailable.");
  const asset = await fetch(`${baseURL}/_next/static/${servedBuild}/_buildManifest.js`);
  if (asset.status !== 200) throw new Error("Refused: port 3000 is not serving the expected build asset.");

  assertFixtureUploadDirectoriesAreNew();
}

async function adminUsers(page: Page, query = "") {
  const response = await page.request.get(`/api/admin/users${query}`);
  if (response.status() !== 200) throw new Error(`GET /api/admin/users failed: ${response.status()} ${await response.text()}`);
  return (await response.json()) as AdminUserList;
}

async function chooseSystemBug(dialog: Locator) {
  const category = dialog.locator('select[name="category"], select[aria-label*="Phân loại"]');
  if (await category.count()) {
    await category.first().selectOption("SYSTEM_BUG");
    return;
  }
  const radio = dialog.getByRole("radio", { name: /Lỗi hệ thống/i });
  if (await radio.count()) {
    await radio.check();
    return;
  }
  await dialog.getByRole("button", { name: /Lỗi hệ thống/i }).click();
}

test.describe("Sprint-04 — Admin Users, Feedback & RBAC", () => {
  test.describe.configure({ mode: "default" });

  test.beforeAll(async ({ browser }: { browser: Browser }) => {
    await verifyQaDatabase();
    if (process.env.QA_ALLOW_SYNTHETIC_CONSENT !== "1") {
      throw new Error("Blocked before writes: user approval is required to record consent for synthetic QA fixtures.");
    }

    adminPassword = `S04-${randomUUID()}-Aa1!`;
    const adminPasswordHash = await hash(adminPassword, { type: argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
    const adminAuthPool = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
    try {
      const updated = await adminAuthPool.request()
        .input("id", sql.NVarChar(36), adminId)
        .input("email", sql.NVarChar(255), adminEmail)
        .input("password", sql.NVarChar(sql.MAX), adminPasswordHash)
        .query(`
          UPDATE a SET password=@password,updatedAt=SYSUTCDATETIME()
          FROM dbo.account a JOIN dbo.[user] u ON u.id=a.userId
          WHERE u.id=@id AND u.email=@email AND a.providerId='credential';
        `);
      if (updated.rowsAffected[0] !== 1) throw new Error("Could not rotate the isolated Admin fixture credential.");
    } finally {
      await adminAuthPool.close();
    }

    adminContext = await browser.newContext({ baseURL, locale: "vi-VN", timezoneId: "Asia/Ho_Chi_Minh" });
    adminPage = await adminContext.newPage();
    await login(adminPage, adminEmail, adminPassword);

    const auth = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
    try {
      const passwordHash = await hash(userPassword, { type: argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
      for (let i = 0; i < fixtureUsers.length; i++) {
        const user = fixtureUsers[i];
        await auth.request()
          .input("id", sql.NVarChar(36), user.id)
          .input("name", sql.NVarChar(255), user.name)
          .input("email", sql.NVarChar(255), user.email)
          .input("status", sql.VarChar(32), user.status)
          .input("role", sql.VarChar(32), user.role)
          .input("password", sql.NVarChar(sql.MAX), passwordHash)
          .query(`
            INSERT dbo.[user](id,name,email,emailVerified,createdAt,updatedAt,account_status,app_role)
            VALUES(@id,@name,@email,1,SYSUTCDATETIME(),SYSUTCDATETIME(),@status,@role);
            INSERT dbo.account(id,userId,accountId,providerId,password,createdAt,updatedAt)
            VALUES(NEWID(),@id,@id,'credential',@password,SYSUTCDATETIME(),SYSUTCDATETIME());
          `);
      }
    } finally {
      await auth.close();
    }

    for (const user of fixtureUsers) await grantSyntheticFixtureConsent(user.id, user.email, userPassword);

    // A disabled account must still complete the official consent flow first.
    const disabledFixture = fixtureUsers[1];
    const disabledResponse = await adminPage.request.patch(`/api/admin/users/${disabledFixture.id}/status`, {
      data: { status: "DISABLED" },
    });
    if (disabledResponse.status() !== 200 || (await disabledResponse.json()).accountStatus !== "DISABLED") {
      throw new Error("Could not disable the isolated USER fixture through the Admin API.");
    }
  });

  test.afterAll(async () => {
    if (adminPage) {
      const failures: string[] = [];
      for (const user of fixtureUsers) {
        try {
          const response = await adminPage.request.delete(`/api/admin/users/${user.id}`, {
            data: { emailConfirmation: user.email, reason: "Sprint-04 QA fixture cleanup" },
          });
          if (![200, 202, 404].includes(response.status())) {
            failures.push(`${user.email}: HTTP ${response.status()} ${await response.text()}`);
          }
        } catch (error) {
          failures.push(`${user.email}: ${String(error)}`);
        }
      }
      try {
        await removeNewFixtureUploadDirectories();
      } catch (error) {
        failures.push(`QA upload fixture cleanup: ${String(error)}`);
      }
      await adminContext?.close();
      if (failures.length) throw new Error(`QA fixture cleanup needs attention:\n${failures.join("\n")}`);
    }
  });

  test("S04-RBAC-01/02/03: Guest and USER cannot reach admin pages or APIs", async ({ browser }) => {
    const guestContext = await browser.newContext({ baseURL });
    const guest = await guestContext.newPage();
    const requestedPath = "/admin/users?search=qa";
    await guest.goto(requestedPath);
    const guestUrl = new URL(guest.url());
    expect(guestUrl.pathname).toBe("/login");
    expect(guestUrl.searchParams.get("redirect")).toBe(requestedPath);
    const guestApi = await guest.request.get("/api/admin/users");
    expect(guestApi.status()).toBe(401);
    expect.soft(await guestApi.json()).toMatchObject({ error: "UNAUTHORIZED" });
    await guestContext.close();

    const userContext = await browser.newContext({ baseURL });
    const userPage = await userContext.newPage();
    await login(userPage, fixtureUsers[0].email, userPassword);
    await userPage.goto("/admin/users");
    await userPage.waitForURL(url => url.pathname === "/home", { timeout: 15_000 });
    await expect(userPage.getByRole("heading", { name: /Quản lý tài khoản/i })).toHaveCount(0);
    const userApi = await userPage.request.get("/api/admin/users");
    expect(userApi.status()).toBe(403);
    expect.soft(await userApi.json()).toMatchObject({ error: "FORBIDDEN" });
    await userContext.close();
  });

  test("S04-USR-01..08: Account list, filters, pagination, search and detail drawer", async () => {
    const page = adminPage!;
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/admin/users");

    const firstPage = await adminUsers(page, "?page=1&pageSize=10");
    expect(firstPage.pagination.page).toBe(1);
    expect(firstPage.pagination.limit).toBe(10);
    expect(firstPage.pagination.totalItems).toBeGreaterThanOrEqual(12);
    expect(firstPage.items.length).toBeLessThanOrEqual(10);
    expect(firstPage.items[0]).toEqual(expect.objectContaining({ id: expect.any(String), email: expect.any(String), appRole: expect.any(String), accountStatus: expect.any(String) }));
    for (const key of ["password", "passwordHash", "token", "sessionToken"]) expect(JSON.stringify(firstPage)).not.toContain(key);

    const search = page.getByPlaceholder(/Tìm theo tên hoặc email/);
    await search.fill(fixtureUsers[0].name);
    await expect(page.getByText(fixtureUsers[0].email)).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`search=${runId}`));

    const status = page.getByLabel("Trạng thái", { exact: true });
    await status.selectOption("ACTIVE");
    const role = page.getByLabel("Vai trò", { exact: true });
    await role.selectOption("USER");
    await expect(page).toHaveURL(/status=ACTIVE/);
    await expect(page).toHaveURL(/role=USER/);

    await search.fill(`no-match-${runId}`);
    await expect(page.getByText("Không tìm thấy tài khoản người dùng nào phù hợp")).toBeVisible();
    await page.getByRole("button", { name: /Xóa bộ lọc/i }).click();

    await search.fill(`qa-sprint04-${runId}`);
    await expect(page.getByText(fixtureUsers[0].email)).toBeVisible();
    const userRow = page.getByRole("row").filter({ hasText: fixtureUsers[0].email });
    await userRow.getByRole("button").last().click();
    await page.getByRole("menuitem", { name: /Xem chi tiết/i }).click();
    const drawer = page.getByRole("dialog");
    await expect(drawer).toBeVisible();
    await expect(drawer.getByText(fixtureUsers[0].email)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();

    await page.goto(`/admin/users?search=qa-sprint04-${runId}&status=ALL&role=USER&page=1`);
    const next = page.getByRole("button", { name: /Trang sau|Sau/i });
    await expect(next).toBeEnabled();
    await next.click();
    await expect(page).toHaveURL(/page=2/);
    await expect(page).toHaveURL(/search=qa-sprint04/);
    await expect(page).toHaveURL(/role=USER/);
    await page.screenshot({ path: `tests/qa/artifacts/sprint04-users-desktop-${runId}.png` });
  });

  test("S04-USR-09..11: Lock/unlock revokes sessions and self-action is blocked", async ({ browser }) => {
    const page = adminPage!;
    const target = fixtureUsers[0];
    const userContext = await browser.newContext({ baseURL });
    const userPage = await userContext.newPage();
    await login(userPage, target.email, userPassword);

    const disabled = await page.request.patch(`/api/admin/users/${target.id}/status`, { data: { status: "DISABLED" } });
    expect(disabled.status()).toBe(200);
    expect((await disabled.json()).accountStatus).toBe("DISABLED");
    await userPage.goto("/home");
    await userPage.waitForURL(url => url.pathname === "/login", { timeout: 15_000 });

    const enabled = await page.request.patch(`/api/admin/users/${target.id}/status`, { data: { status: "ACTIVE" } });
    expect(enabled.status()).toBe(200);
    expect((await enabled.json()).accountStatus).toBe("ACTIVE");
    await expect(userPage).toHaveURL(/\/login/);
    await userContext.close();

    const list = await adminUsers(page, "?page=1&pageSize=10");
    const selfGuard = await page.request.patch(`/api/admin/users/${list.currentAdminId}/status`, { data: { status: "DISABLED" } });
    expect(selfGuard.status()).toBe(400);
    expect((await selfGuard.json()).error).toBe("SELF_ACTION_NOT_ALLOWED");
    await page.goto(`/admin/users?search=${encodeURIComponent(adminEmail)}`);
    const selfRow = page.getByRole("row").filter({ hasText: adminEmail });
    await selfRow.getByRole("button").last().click();
    await expect(page.getByRole("menuitem", { name: /Khóa tài khoản/i })).toBeDisabled();
    await expect(page.getByRole("menuitem", { name: /Xóa tài khoản/i })).toBeDisabled();
    const selfDelete = await page.request.delete(`/api/admin/users/${list.currentAdminId}`, {
      data: { emailConfirmation: adminEmail },
    });
    expect(selfDelete.status()).toBe(400);
    expect((await selfDelete.json()).error).toBe("SELF_ACTION_NOT_ALLOWED");
  });

  test("S04-USR-12: Concurrent admin locks cannot leave zero active admins", async ({ browser }) => {
    const page = adminPage!;
    const activeAdmins = await adminUsers(page, "?page=1&pageSize=10&status=ACTIVE&role=CATALOG_ADMIN");
    test.skip(activeAdmins.pagination.totalItems !== 2, "AC-04.4 requires a disposable fixture with exactly two active admins.");
    expect(activeAdmins.pagination.totalItems).toBe(2);

    const qaAdmin = fixtureUsers[11];
    const qaAdminContext = await browser.newContext({ baseURL });
    const qaAdminPage = await qaAdminContext.newPage();
    await login(qaAdminPage, qaAdmin.email, userPassword);
    const primaryAdminId = activeAdmins.currentAdminId;
    try {
      const [disableQaAdmin, disablePrimaryAdmin] = await Promise.all([
        page.request.patch(`/api/admin/users/${qaAdmin.id}/status`, { data: { status: "DISABLED" } }),
        qaAdminPage.request.patch(`/api/admin/users/${primaryAdminId}/status`, { data: { status: "DISABLED" } }),
      ]);
      expect([200, 400, 401, 403]).toContain(disableQaAdmin.status());
      expect([200, 400, 401, 403]).toContain(disablePrimaryAdmin.status());
      expect([disableQaAdmin.status(), disablePrimaryAdmin.status()].filter(statusCode => statusCode === 200)).toHaveLength(1);

      const auth = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
      try {
        const statuses = await auth.request()
          .input("primaryId", sql.NVarChar(36), primaryAdminId)
          .input("qaId", sql.NVarChar(36), qaAdmin.id)
          .query("SELECT id, account_status FROM dbo.[user] WHERE id IN (@primaryId,@qaId)");
        const activeCount = statuses.recordset.filter((row: { account_status: string }) => row.account_status === "ACTIVE").length;
        expect(activeCount).toBe(1);
      } finally {
        await auth.close();
      }
    } finally {
      // Restore the two disposable test actors even when the race assertion fails.
      const auth = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
      let statuses: Array<{ id: string; account_status: string }>;
      try {
        const result = await auth.request()
          .input("primaryId", sql.NVarChar(36), primaryAdminId)
          .input("qaId", sql.NVarChar(36), qaAdmin.id)
          .query("SELECT id, account_status FROM dbo.[user] WHERE id IN (@primaryId,@qaId)");
        statuses = result.recordset;
        if (!statuses.some(row => row.id === primaryAdminId && row.account_status === "ACTIVE") &&
            !statuses.some(row => row.id === qaAdmin.id && row.account_status === "ACTIVE")) {
          await auth.request().input("qaId", sql.NVarChar(36), qaAdmin.id).query("UPDATE dbo.[user] SET account_status='ACTIVE' WHERE id=@qaId");
          statuses = statuses.map(row => row.id === qaAdmin.id ? { ...row, account_status: "ACTIVE" } : row);
        }
      } finally {
        await auth.close();
      }

      let primaryIsActive = statuses.some(row => row.id === primaryAdminId && row.account_status === "ACTIVE");
      let qaIsActive = statuses.some(row => row.id === qaAdmin.id && row.account_status === "ACTIVE");
      if (!qaIsActive) {
        await login(page, adminEmail, adminPassword);
        const restored = await page.request.patch(`/api/admin/users/${qaAdmin.id}/status`, { data: { status: "ACTIVE" } });
        expect(restored.status()).toBe(200);
        qaIsActive = true;
      }
      if (!primaryIsActive) {
        await login(qaAdminPage, qaAdmin.email, userPassword);
        const restored = await qaAdminPage.request.patch(`/api/admin/users/${primaryAdminId}/status`, { data: { status: "ACTIVE" } });
        expect(restored.status()).toBe(200);
        primaryIsActive = true;
      }
      expect(primaryIsActive && qaIsActive).toBe(true);
      await login(page, adminEmail, adminPassword);
      await qaAdminContext.close();
    }
  });

  test("S04-FB-01..09: Sidebar modal validation, image handling, retry and success", async ({ browser }) => {
    const context = await browser.newContext({ baseURL, viewport: { width: 1440, height: 900 }, locale: "vi-VN" });
    const page = await context.newPage();
    await login(page, fixtureUsers[0].email, userPassword);
    await page.goto("/home");
    const trigger = page.getByRole("button", { name: /Góp ý/i });
    await expect(trigger).toBeVisible();
    await trigger.click();
    const dialog = page.getByRole("dialog", { name: /Góp ý & Báo lỗi cho Memoha/i });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(/Ý kiến chân thành của bạn/i)).toBeVisible();
    await chooseSystemBug(dialog);

    const title = dialog.getByLabel("Tiêu đề", { exact: true });
    const description = dialog.getByLabel("Mô tả chi tiết", { exact: true });
    const submit = dialog.getByRole("button", { name: /Gửi góp ý/i });
    await title.fill("Abcd");
    await description.fill("123456789");
    await submit.click();
    await expect(dialog.getByText(/tối thiểu 5 ký tự/i)).toBeVisible();
    await expect(dialog.getByText(/tối thiểu 10 ký tự/i)).toBeVisible();
    await title.fill("Sprint04 QA feedback");
    await description.fill("Mô tả kiểm thử đủ độ dài để QA xác nhận lỗi.");

    const fileInput = dialog.locator('input[type="file"]');
    await fileInput.setInputFiles({ name: "too-large.png", mimeType: "image/png", buffer: Buffer.alloc(5 * 1024 * 1024 + 1) });
    await expect(dialog.getByText(/Dung lượng ảnh không được vượt quá 5MB/i)).toBeVisible();
    await fileInput.setInputFiles(resolve("tests/qa/fixtures/qa-upload-gift.png"));
    await expect(dialog.locator("img")).toBeVisible();
    await expect(dialog.getByRole("button", { name: /Xóa ảnh|Gỡ ảnh|Xóa tệp/i })).toBeVisible();
    await page.screenshot({ path: `tests/qa/artifacts/sprint04-feedback-modal-desktop-${runId}.png` });

    let postCount = 0;
    await page.route("**/api/feedbacks", async route => {
      if (route.request().method() !== "POST") return route.continue();
      postCount++;
      await new Promise(resolveDelay => setTimeout(resolveDelay, 500));
      await route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "INTERNAL_ERROR", message: "QA forced failure" }) });
    });
    await submit.click();
    await expect(dialog.getByRole("button", { name: /Đang gửi/i })).toBeDisabled();
    await expect(dialog.getByText(/Không thể gửi góp ý lúc này/i)).toBeVisible();
    expect(postCount).toBe(1);
    await expect(title).toHaveValue("Sprint04 QA feedback");
    await expect(description).toHaveValue("Mô tả kiểm thử đủ độ dài để QA xác nhận lỗi.");
    await expect(dialog.locator("img")).toBeVisible();
    await page.unroute("**/api/feedbacks");

    const submitted = page.waitForResponse(response => response.url().includes("/api/feedbacks") && response.request().method() === "POST");
    await dialog.getByRole("button", { name: /Gửi góp ý/i }).click();
    const response = await submitted;
    expect(response.status()).toBe(201);
    const result = await response.json() as { id: string; status: string };
    expect(result.status).toBe("NEW");
    feedbackId = result.id;
    feedbackTitle = "Sprint04 QA feedback";
    await expect(dialog).toBeHidden();
    await expect(page.getByText(/Cảm ơn bạn đã góp ý!/i)).toBeVisible();

    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: /Góp ý/i }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.screenshot({ path: `tests/qa/artifacts/sprint04-feedback-modal-mobile-${runId}.png` });
    await page.getByRole("button", { name: /Đóng|Hủy/i }).first().click();
    await context.close();
  });

  test("S04-KAN-01..09: Kanban transitions, rollback, attachment lightbox and private notes", async ({ browser }) => {
    expect(feedbackId, "Feedback must be created by the preceding form test").toBeTruthy();
    const page = adminPage!;
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/admin/feedbacks");
    const boardResponse = await page.request.get("/api/admin/feedbacks");
    expect(boardResponse.status()).toBe(200);
    const board = await boardResponse.json() as { columns: Record<string, Array<Record<string, unknown>>>; counts: Record<string, number> };
    expect(Object.keys(board.columns).sort()).toEqual(["IN_PROGRESS", "NEW", "RESOLVED"]);
    expect(JSON.stringify(board.columns)).not.toContain("internalNotes");
    expect(JSON.stringify(board.columns)).not.toContain("description");
    expect(JSON.stringify(board.columns)).not.toContain(fixtureUsers[0].email);
    const card = page.locator('[draggable="true"]').filter({ hasText: feedbackTitle });
    await expect(card).toBeVisible();
    const inProgress = page.getByRole("region", { name: /Đang xử lý/i });
    const moved = page.waitForResponse(response => response.url().includes(`/api/admin/feedbacks/${feedbackId}`) && response.request().method() === "PATCH");
    await card.dragTo(inProgress);
    const movedResponse = await moved;
    expect(movedResponse.status()).toBe(200);
    expect((await movedResponse.json()).status).toBe("IN_PROGRESS");
    await expect(inProgress.getByText(feedbackTitle)).toBeVisible();

    await page.route(`**/api/admin/feedbacks/${feedbackId}`, async route => {
      if (route.request().method() === "PATCH") {
        await route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "INTERNAL_ERROR", message: "QA forced failure" }) });
      } else {
        await route.continue();
      }
    });
    const resolved = page.getByRole("region", { name: /Đã hoàn tất/i });
    await inProgress.locator('[draggable="true"]').filter({ hasText: feedbackTitle }).dragTo(resolved);
    await expect(page.getByText(/Không thể cập nhật trạng thái/i)).toBeVisible();
    await expect(inProgress.getByText(feedbackTitle)).toBeVisible();
    await page.unroute(`**/api/admin/feedbacks/${feedbackId}`);

    const detailResponse = await page.request.get(`/api/admin/feedbacks/${feedbackId}`);
    expect(detailResponse.status()).toBe(200);
    const detail = await detailResponse.json() as { status: string; attachmentUrl: string | null; internalNotes: string | null };
    expect(detail.status).toBe("IN_PROGRESS");
    expect(detail.attachmentUrl).toBeTruthy();

    await inProgress.locator('[draggable="true"]').filter({ hasText: feedbackTitle }).click();
    const dialog = page.getByRole("dialog").last();
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(fixtureUsers[0].email)).toBeVisible();
    const note = `QA internal note ${runId}`;
    await dialog.getByLabel(/Ghi chú nội bộ dành cho Admin/i).fill(note);
    await dialog.getByRole("button", { name: /Lưu ghi chú/i }).click();
    await expect(page.getByText(/Đã lưu ghi chú/i)).toBeVisible();
    await expect((await (await page.request.get(`/api/admin/feedbacks/${feedbackId}`)).json()).internalNotes).toBe(note);

    const attachment = await page.request.get(`/api/admin/feedbacks/${feedbackId}/attachment`);
    expect(attachment.status()).toBe(200);
    expect(attachment.headers()["cache-control"]).toContain("private");
    expect(attachment.headers()["x-content-type-options"]).toBe("nosniff");
    await dialog.locator("img").last().click();
    await expect(page.getByRole("dialog")).toHaveCount(2);
    await page.screenshot({ path: `tests/qa/artifacts/sprint04-feedback-kanban-desktop-${runId}.png` });

    const userContext = await browser.newContext({ baseURL });
    const userPage = await userContext.newPage();
    await login(userPage, fixtureUsers[0].email, userPassword);
    const forbidden = await userPage.request.get(`/api/admin/feedbacks/${feedbackId}`);
    expect(forbidden.status()).toBe(403);
    await userContext.close();
  });

  test("S04-USR-13..15: Delete modal requires matching email and reports two-phase result", async () => {
    const page = adminPage!;
    const target = fixtureUsers[2];
    await page.goto(`/admin/users?search=${encodeURIComponent(target.email)}`);
    const row = page.getByRole("row").filter({ hasText: target.email });
    await row.getByRole("button").last().click();
    await page.getByRole("menuitem", { name: /Xóa tài khoản/i }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    const confirmation = dialog.locator('input[type="text"], input[type="email"]').last();
    const confirmButton = dialog.getByRole("button", { name: /Xác nhận xóa/i });
    await expect(confirmButton).toBeDisabled();
    await confirmation.fill("wrong@example.test");
    await expect(confirmButton).toBeDisabled();
    await confirmation.fill(` ${target.email.toUpperCase()} `);
    await expect(confirmButton).toBeEnabled();
    const deletion = page.waitForResponse(response => response.url().includes(`/api/admin/users/${target.id}`) && response.request().method() === "DELETE");
    await confirmButton.click();
    const response = await deletion;
    expect([200, 202]).toContain(response.status());
    const body = await response.json() as { status: "DELETED" | "PENDING"; accountStatus?: string };
    expect(["DELETED", "PENDING"]).toContain(body.status);
    if (response.status() === 202) expect(body.accountStatus).toBe("DELETION_PENDING");
    await page.screenshot({ path: `tests/qa/artifacts/sprint04-users-delete-result-${runId}.png` });
  });
});
