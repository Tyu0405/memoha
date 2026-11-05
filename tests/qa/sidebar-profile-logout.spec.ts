import { expect, test } from "@playwright/test";
import sql from "mssql";
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { loadEnvFile } from "node:process";
import { databaseConfig } from "../../src/server/db/pools.ts";

if (existsSync(".env.local")) loadEnvFile(".env.local");

const userEmail = "feedback-user@example.test";
const userPassword = "feedback-pass-12345";
const sharedArtifactsDir = "C:\\Users\\Admin\\OpenBot\\Shared\\qa-evidence-feedback";

test.describe("Case Sidebar User Profile, Popover and Logout Flow", () => {
  test.setTimeout(120_000);

  test.beforeEach(async () => {
    const dbUrl = process.env.AUTH_DATABASE_URL || "mssql://app_auth:Memoha1!281e634a60740da4381c8d3e6cdc95ec80c1a9ee3f3d0d14@127.0.0.1:1433/memoha?encrypt=true&trustServerCertificate=true";
    const auth = await new sql.ConnectionPool(databaseConfig(dbUrl)).connect();
    try {
      await auth.request().query("DELETE dbo.rateLimit");
    } finally {
      await auth.close();
    }
  });

  test("1. Desktop: Verify Nav Rename, Profile Button, Popover and Dashboard Layout", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 850 });
    await page.goto("/login");
    await page.getByLabel("Email", { exact: true }).fill(userEmail);
    await page.getByLabel("Mật khẩu", { exact: true }).fill(userPassword);
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await page.waitForURL(url => !url.pathname.startsWith("/login"), { timeout: 30_000 });

    await page.goto("/home");
    await page.waitForLoadState("networkidle");

    // 1. Kiểm tra sidebar navigation: Dashboard xuất hiện, Goc Binh Yen bị gỡ, Cai dat bị gỡ khỏi nav chính
    const sidebar = page.locator("aside");
    await expect(sidebar).toBeVisible();

    const dashboardLink = sidebar.locator("nav a[href='/home']");
    await expect(dashboardLink).toBeVisible();
    expect(await dashboardLink.innerText()).toContain("Dashboard");
    expect(await sidebar.locator("nav").innerText()).not.toContain("Góc Bình Yên");
    expect(await sidebar.locator("nav").innerText()).not.toContain("Cài đặt");

    // 2. Kiểm tra nút User Profile ở đáy sidebar
    const profileBtn = sidebar.locator("button[aria-haspopup='menu']");
    await expect(profileBtn).toBeVisible();
    const profileText = await profileBtn.innerText();
    console.log("[User Profile Button Text]:", profileText);
    expect(profileText).toContain("User Feedback");

    const chevron = profileBtn.locator("svg").last();
    await expect(chevron).toBeVisible();

    // 3. Mở Popover nổi lên trên
    await profileBtn.click();
    const popover = sidebar.locator("div[role='menu'][aria-label='Tài khoản']");
    await expect(popover).toBeVisible({ timeout: 5_000 });

    const accountItem = popover.locator("button[role='menuitem']", { hasText: "Thông tin tài khoản" });
    const settingsItem = popover.locator("button[role='menuitem']", { hasText: "Cài đặt" });
    const logoutItem = popover.locator("button[role='menuitem']", { hasText: "Đăng xuất" });

    await expect(accountItem).toBeVisible();
    await expect(settingsItem).toBeVisible();
    await expect(logoutItem).toBeVisible();

    // Kiểm tra màu đỏ của nút đăng xuất
    const logoutColor = await logoutItem.evaluate(el => window.getComputedStyle(el).color);
    console.log("[Logout Button Text Color]:", logoutColor);
    expect(logoutColor).toMatch(/rgb\((23[0-9]|255|220|239),\s*[0-9]+,\s*[0-9]+\)/i); // text-red-600

    // Lưu snapshot popover
    const localArtifacts = path.join(process.cwd(), "tests", "qa", "artifacts");
    if (!existsSync(localArtifacts)) mkdirSync(localArtifacts, { recursive: true });
    if (!existsSync(sharedArtifactsDir)) mkdirSync(sharedArtifactsDir, { recursive: true });

    const popoverScreen = path.join(localArtifacts, "sidebar-profile-popover.png");
    await page.screenshot({ path: popoverScreen });
    copyFileSync(popoverScreen, path.join(sharedArtifactsDir, "sidebar-profile-popover.png"));
    console.log("[Saved Popover Screenshot]");

    // 4. Fix lỗi Lịch và Ghi chú trên Dashboard
    const calendarWidget = page.locator("section[aria-label='Lịch tháng']");
    const notesWidget = page.locator("section[aria-labelledby='quick-note-heading']");
    await expect(calendarWidget).toBeVisible();
    await expect(notesWidget).toBeVisible();
    const calBox = (await calendarWidget.boundingBox())!;
    const notesBox = (await notesWidget.boundingBox())!;
    expect(calBox.y).toBeGreaterThanOrEqual(64);
    expect(notesBox.y - (calBox.y + calBox.height)).toBeGreaterThanOrEqual(0);
  });

  test("2. Verify Logout Flow and Session Clearance", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 850 });
    await page.goto("/login");
    await page.getByLabel("Email", { exact: true }).fill(userEmail);
    await page.getByLabel("Mật khẩu", { exact: true }).fill(userPassword);
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await page.waitForURL(url => !url.pathname.startsWith("/login"), { timeout: 30_000 });

    await page.goto("/home");
    await page.waitForLoadState("networkidle");

    // Mở popover và nhấp Đăng xuất
    const profileBtn = page.locator("aside button[aria-haspopup='menu']");
    await profileBtn.click();

    const logoutItem = page.locator("div[role='menu'] button", { hasText: "Đăng xuất" });
    await expect(logoutItem).toBeVisible();
    await logoutItem.click();

    // Chờ redirect thành công về /login
    await page.waitForURL(url => url.pathname.startsWith("/login"), { timeout: 15_000 });
    expect(page.url()).toMatch(/\/login/);

    // Xuất media bằng chứng redirect về login
    const localArtifacts = path.join(process.cwd(), "tests", "qa", "artifacts");
    const logoutScreen = path.join(localArtifacts, "logout-redirect-login.png");
    await page.screenshot({ path: logoutScreen });
    copyFileSync(logoutScreen, path.join(sharedArtifactsDir, "logout-redirect-login.png"));
    console.log("[Saved Logout Screenshot]");

    // Kiểm tra session đã bị xóa: vào lại /home phải bị chuyển hướng lại về /login
    await page.goto("/home");
    await page.waitForURL(url => url.pathname.startsWith("/login"), { timeout: 15_000 });
    expect(page.url()).toMatch(/\/login/);
  });

  test("3. Mobile Viewport: Dashboard Dock and Cai dat", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/login");
    await page.getByLabel("Email", { exact: true }).fill(userEmail);
    await page.getByLabel("Mật khẩu", { exact: true }).fill(userPassword);
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await page.waitForURL(url => !url.pathname.startsWith("/login"), { timeout: 30_000 });

    await page.goto("/home");
    await page.waitForLoadState("networkidle");

    const dock = page.locator("nav.mobile-navigation-dock");
    await expect(dock).toBeVisible();
    expect(await dock.innerText()).toContain("Dashboard");
    expect(await dock.innerText()).toContain("Cài đặt");
  });
});
