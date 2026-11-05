import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { hash, argon2id } from "argon2";
import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools";
import { withUserContext } from "../../src/server/db/tenant";

const email = `browser-${randomUUID()}@example.test`;
const gatePassword = "route gate 6";
const gateAccounts = [
  { id: randomUUID(), role: "USER", status: "PENDING_CONSENT" },
  { id: randomUUID(), role: "USER", status: "ACTIVE" },
  { id: randomUUID(), role: "CATALOG_ADMIN", status: "ACTIVE" },
];
test.beforeAll(async () => {
  const config = databaseConfig(process.env.AUTH_DATABASE_URL!);
  if (!["localhost", "127.0.0.1"].includes(config.server)) throw new Error("Browser tests require local SQL Server");
  const db = await new sql.ConnectionPool(config).connect();
  try {
    await db.request().query("DELETE dbo.rateLimit");
    const password = await hash(gatePassword, { type: argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
    for (const account of gateAccounts) await db.request().input("id", account.id).input("email", `${account.id}@example.test`).input("role", account.role).input("status", account.status).input("password", password).query(`
      INSERT dbo.[user] (id,name,email,emailVerified,createdAt,updatedAt,account_status,app_role)
      VALUES (@id,N'Route gate',@email,1,SYSUTCDATETIME(),SYSUTCDATETIME(),@status,@role);
      INSERT dbo.account (id,userId,accountId,providerId,password,createdAt,updatedAt)
      VALUES (NEWID(),@id,@id,'credential',@password,SYSUTCDATETIME(),SYSUTCDATETIME());
    `);
  }
  finally { await db.close(); }
});

test.afterAll(async () => {
  const config = databaseConfig(process.env.AUTH_DATABASE_URL!);
  if (!["localhost", "127.0.0.1"].includes(config.server)) throw new Error("Browser tests require local SQL Server");
  const db = await new sql.ConnectionPool(config).connect();
  try {
    for (const account of gateAccounts) await db.request().input("id", account.id).query("DELETE dbo.[session] WHERE userId=@id; DELETE dbo.account WHERE userId=@id; DELETE dbo.[user] WHERE id=@id");
    const user = await db.request().input("email", email).query("SELECT id FROM dbo.[user] WHERE email=@email");
    if (user.recordset[0]) await withUserContext(user.recordset[0].id, async tx => {
      await tx.request().input("userId", user.recordset[0].id).query("DELETE dbo.ConsentRecords WHERE user_id=@userId; DELETE dbo.UserSettings WHERE user_id=@userId");
    });
    await db.request().input("email", email).query("DELETE dbo.[user] WHERE email=@email");
  }
  finally { await db.close(); }
});
test("private routes redirect anonymous and pending-consent accounts", async ({ page }) => {
  for (const path of ["/home", "/relationships", "/catalog"]) {
    await page.goto(path);
    await expect.soft(page).toHaveURL(/\/login$/);
  }
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(`${gateAccounts[0].id}@example.test`);
  await page.getByLabel("Mật khẩu", { exact: true }).fill(gatePassword);
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  for (const path of ["/home", "/relationships", "/catalog"]) {
    await page.goto(path);
    await expect.soft(page).toHaveURL(/\/onboarding$/);
  }
});

test("catalog requires catalog-admin", async ({ page, context }) => {
  for (const account of gateAccounts.slice(1)) {
    await context.clearCookies();
    await page.goto("/login");
    await page.getByLabel("Email", { exact: true }).fill(`${account.id}@example.test`);
    await page.getByLabel("Mật khẩu", { exact: true }).fill(gatePassword);
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await expect(page).toHaveURL(account.role === "USER" ? /\/home$/ : /\/catalog$/);
    await page.goto("/catalog");
    await expect.soft(page).toHaveURL(account.role === "USER" ? /\/home$/ : /\/catalog$/);
    if (account.role === "CATALOG_ADMIN") {
      await expect(page.getByRole("heading", { name: "Danh mục quà tặng", exact: true })).toBeVisible();
      await page.goto("/");
      await expect.soft(page).toHaveURL(/\/$/);
    }
  }
});

test("signup, verify, login, forgot and reset through the browser", async ({ page, request }) => {
  test.setTimeout(60000);
  const linkFromMail = async (subject: string) => {
    const response = await request.get(`http://127.0.0.1:8025/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`);
    const { messages } = await response.json();
    const mail = messages.find((item: { Subject: string }) => item.Subject.includes(subject));
    expect(mail).toBeTruthy();
    const body = await (await request.get(`http://127.0.0.1:8025/api/v1/message/${mail.ID}`)).json();
    return body.HTML.match(/href="([^"]+)"/)[1].replaceAll("&amp;", "&");
  };
  await page.goto("/signup");
  await page.getByLabel("Tên hiển thị").fill("Hoàng kiểm thử");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Mật khẩu", { exact: true }).fill("mật  6");
  await page.getByRole("button", { name: "Đăng ký" }).click();
  await expect(page.getByRole("status")).toContainText("Kiểm tra email");
  await page.goto(await linkFromMail("Xác minh"));
  await expect(page).toHaveURL(/\/login/);
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Mật khẩu", { exact: true }).fill("mật  6");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByLabel("Tôi đồng ý với Điều khoản dịch vụ").check();
  await page.getByRole("button", { name: "Bắt đầu sử dụng Memoha" }).click();
  await expect(page).toHaveURL(/\/home$/);
  await page.goto("/login");
  await page.getByRole("link", { name: "Quên mật khẩu?" }).click();
  await expect(page).toHaveURL(/\/forgot-password$/);
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByRole("button", { name: "Gửi link đặt lại" }).click();
  await expect(page.getByRole("status")).toContainText("Nếu email có tài khoản");
  await page.goto(await linkFromMail("Đặt lại"));
  await page.getByLabel("Mật khẩu mới", { exact: true }).fill("mới  6");
  await page.getByRole("button", { name: "Đổi mật khẩu" }).click();
  await expect(page.getByRole("status")).toContainText("Mật khẩu đã đổi");
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Mật khẩu", { exact: true }).fill("mới  6");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page).toHaveURL(/\/home$/);
});

test("invalid reset links offer keyboard-accessible recovery", async ({ page }) => {
  await page.goto("/reset-password?error=INVALID_TOKEN");
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Link không hợp lệ");
  await expect(page.getByLabel("Mật khẩu mới", { exact: true })).toHaveCount(0);
  const recovery = page.getByRole("link", { name: "Yêu cầu link mới" });
  await recovery.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/forgot-password$/);
  await page.goto("/reset-password");
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Link không hợp lệ");
});

test("auth fits narrow screens and respects reduced motion with visible keyboard focus", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const path of ["/login", "/signup", "/forgot-password", "/reset-password?token=example"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    const input = page.locator("input").first();
    await input.focus();
    await page.keyboard.press("Tab");
    expect(await page.locator(":focus").evaluate(element => getComputedStyle(element).outlineStyle)).toBe("solid");
    expect(await page.locator("main").evaluate(element => getComputedStyle(element).animationName)).toBe("none");
  }
  await page.goto("/signup");
  await page.screenshot({ path: "test-results/auth-mobile.png", fullPage: true, caret: "initial" });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/login");
  await page.screenshot({ path: "test-results/auth-desktop.png", fullPage: true, caret: "initial" });
});

test("network failure announces recovery and releases the pending form", async ({ page }) => {
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/auth/sign-in/email", async route => { await held; await route.abort(); });
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill("offline@example.test");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("123456");
  await page.getByLabel("Mật khẩu", { exact: true }).press("Enter");
  await expect(page.getByRole("button", { name: "Đang xử lý…" })).toBeDisabled();
  await expect(page.locator("form")).toHaveAttribute("aria-busy", "true");
  await expect(page.getByRole("status")).toContainText("Đang xử lý");
  release();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Không thể kết nối");
  await expect(page.getByRole("button", { name: "Đăng nhập", exact: true })).toBeEnabled();
});

test("under 16 or missing consent cannot onboard; consenting completes onboarding", async ({ page }) => {
  await page.goto("/signup");
  await page.getByLabel("Tên hiển thị").fill("Tuổi nhỏ");
  await page.getByLabel("Email", { exact: true }).fill(`under16-${randomUUID()}@example.test`);
  await page.getByLabel("Mật khẩu", { exact: true }).fill("123456");
  await page.getByLabel("Tôi xác nhận từ 16 tuổi trở lên").uncheck();
  await page.getByRole("button", { name: "Đăng ký" }).click();
  await expect(page.getByRole("status")).toHaveCount(0);

  // Check onboarding UI page
  await page.goto("/onboarding");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Điều khoản & Sự đồng ý");
  await expect(page.getByRole("button", { name: "Bắt đầu sử dụng Memoha" })).toBeDisabled();
  await page.getByLabel("Tôi đồng ý với Điều khoản dịch vụ").check();
  await expect(page.getByRole("button", { name: "Bắt đầu sử dụng Memoha" })).toBeEnabled();
});

test("consent announces pending and server failure without claiming completion", async ({ page }) => {
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/onboarding/consent", async route => { await held; await route.abort(); });
  await page.goto("/onboarding");
  await expect(page.getByLabel("Tôi đồng ý với Điều khoản dịch vụ")).not.toBeChecked();
  await page.getByLabel("Tôi đồng ý với Điều khoản dịch vụ").check();
  await page.getByRole("button", { name: "Bắt đầu sử dụng Memoha" }).click();
  await expect(page.getByRole("status")).toContainText("Đang hoàn tất");
  await expect(page.locator("form")).toHaveAttribute("aria-busy", "true");
  await expect(page.getByRole("button", { name: "Đang hoàn tất…" })).toBeDisabled();
  release();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Không thể kết nối");
  await expect(page.getByRole("button", { name: "Bắt đầu sử dụng Memoha" })).toBeEnabled();
  await expect(page).toHaveURL(/\/onboarding$/);
});


test("signup and password recovery announce pending and let users retry network failures", async ({ page }) => {
  for (const state of [
    { path: "/signup", endpoint: "sign-up/email", action: "Đăng ký" },
    { path: "/forgot-password", endpoint: "request-password-reset", action: "Gửi link đặt lại" },
    { path: "/reset-password?token=example", endpoint: "reset-password", action: "Đổi mật khẩu" },
  ]) {
    let release!: () => void;
    const held = new Promise<void>(resolve => { release = resolve; });
    const endpoint = `**/api/auth/${state.endpoint}`;
    await page.route(endpoint, async route => { await held; await route.abort(); });
    await page.goto(state.path);
    for (const input of await page.locator('input:not([type="checkbox"])').all()) {
      await input.fill(await input.getAttribute("name") === "password" ? "123456" : "retry@example.test");
    }
    await page.getByRole("button", { name: state.action, exact: true }).click();
    await expect(page.getByRole("status")).toContainText("Đang xử lý");
    await expect(page.getByRole("button", { name: "Đang xử lý…" })).toBeDisabled();
    release();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Không thể kết nối");
    await expect(page.getByRole("button", { name: state.action, exact: true })).toBeEnabled();
    await page.unroute(endpoint);
  }
});
