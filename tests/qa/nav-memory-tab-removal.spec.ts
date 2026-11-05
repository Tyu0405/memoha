import { expect, test, type Page } from "@playwright/test";
import sql from "mssql";
import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { databaseConfig } from "../../src/server/db/pools.ts";

if (existsSync(".env.local")) loadEnvFile(".env.local");

const userEmail = process.env.QA_USER_EMAIL || "feedback-user@example.test";
const userPassword = process.env.QA_USER_PASSWORD || "feedback-pass-12345";
const artifactsDir = "tests/qa/artifacts";

const expectedUserTabs = [
  { href: "/home", label: /Dashboard/i },
  { href: "/interactions", label: /Tương tác/i },
  { href: "/relationships", label: /Người Thương/i },
  { href: "/events", label: /Sự kiện/i },
  { href: "/gifts", label: /Quà Tặng/i },
];

async function clearRateLimit() {
  const pool = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL || "")).connect();
  try { await pool.request().query("DELETE dbo.rateLimit"); } catch (err) { console.warn("rateLimit clear failed", err); }
  finally { await pool.close(); }
}

async function loginAsUser(page: Page) {
  await page.goto("/login");
  await page.locator('input[type="email"], input[name="email"]').first().fill(userEmail);
  await page.locator('input[type="password"]').first().fill(userPassword);
  await page.getByRole("button", { name: /(đăng nhập|dang nhap|login|sign in)/i }).first().click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 30_000 });
}

function navHrefs(page: Page) {
  return page.locator("aside nav a").evaluateAll((links) => links.map((l) => l.getAttribute("href") || ""));
}

test.describe("Navigation — bỏ tab 'Ký ức' khỏi điều hướng người dùng", () => {
  test.setTimeout(120_000);

  test.beforeEach(async () => { await clearRateLimit(); });

  test("TC-NAV-01: Desktop sidebar không còn 'Ký ức'/timeline, còn đủ 5 tab chính", async ({ page }) => {
    page.setDefaultTimeout(15_000);
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(`${e.name}: ${e.message}`));

    await page.setViewportSize({ width: 1280, height: 850 });
    await loginAsUser(page);
    await page.goto("/home");
    await page.waitForLoadState("networkidle");

    const hrefs = await navHrefs(page);
    console.log("[Desktop nav hrefs]:", hrefs);

    // Không còn timeline
    expect(hrefs.some((h) => h.includes("/timeline")), "Sidebar không được còn link /timeline").toBe(false);
    const sidebarText = (await page.locator("aside").first().innerText()).toLowerCase();
    expect(sidebarText, "Sidebar không được còn chữ 'ký ức'").not.toMatch(/ký ức|ky uc|timeline/);

    // Đủ 5 tab chính, đúng thứ tự
    for (const tab of expectedUserTabs) {
      expect(hrefs.some((h) => h === tab.href), `Thiếu tab ${tab.href}`).toBe(true);
    }
    expect(hrefs.slice(0, 5)).toEqual(expectedUserTabs.map((t) => t.href));

    // Nhãn hiển thị đúng
    const navText = (await page.locator("aside nav").first().innerText()).trim();
    console.log("[Desktop nav labels]:", JSON.stringify(navText));
    for (const tab of expectedUserTabs) expect(navText).toMatch(tab.label);

    expect(pageErrors).toEqual([]);
    await page.screenshot({ path: `${artifactsDir}/nav-desktop-no-memory-tab.png`, fullPage: false });
  });

  test("TC-NAV-02: Mobile dock không còn 'Ký ức', còn 5 tab + Cài đặt", async ({ page }) => {
    page.setDefaultTimeout(15_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await loginAsUser(page);
    await page.goto("/home");
    await page.waitForLoadState("networkidle");

    const dock = page.locator("nav.mobile-navigation-dock");
    await expect(dock).toBeVisible();

    const dockHrefs = await dock.locator("a").evaluateAll((links) => links.map((l) => l.getAttribute("href") || ""));
    console.log("[Mobile dock hrefs]:", dockHrefs);
    expect(dockHrefs.some((h) => h.includes("/timeline")), "Mobile dock không được còn /timeline").toBe(false);

    for (const tab of expectedUserTabs) expect(dockHrefs, `Thiếu tab ${tab.href} trên mobile`).toContain(tab.href);
    expect(dockHrefs, "Mobile dock phải có Cài đặt").toContain("/settings");

    const dockText = (await dock.innerText()).toLowerCase();
    expect(dockText).not.toMatch(/ký ức|ky uc/);

    const box = await dock.boundingBox();
    console.log("[Mobile dock box]:", box);
    expect(box!.x + box!.width).toBeLessThanOrEqual(391);

    await page.screenshot({ path: `${artifactsDir}/nav-mobile-no-memory-tab.png`, fullPage: false });
  });

  test("TC-NAV-03: Điều hướng các tab còn lại hoạt động (desktop + mobile)", async ({ page }) => {
    page.setDefaultTimeout(20_000);
    await page.setViewportSize({ width: 1280, height: 850 });
    await loginAsUser(page);

    for (const tab of expectedUserTabs) {
      await page.goto("/home");
      await page.waitForLoadState("domcontentloaded");
      await page.locator(`aside nav a[href="${tab.href}"]`).first().click();
      await page.waitForURL((url) => url.pathname.startsWith(tab.href), { timeout: 15_000 });
      const h1 = await page.locator("h1").first().innerText();
      const active = await page.locator(`aside nav a[href="${tab.href}"]`).first().getAttribute("aria-current");
      console.log(`[Tab ${tab.href}]`, page.url(), "| h1:", h1.trim(), "| aria-current:", active);
      expect(page.url()).toContain(tab.href);
      expect(h1.trim().length).toBeGreaterThan(0);
      expect(active).toBe("page");
    }

    // Cài đặt qua popover profile trên desktop (menu item là button role=menuitem, không phải link)
    await page.goto("/home");
    await page.waitForLoadState("networkidle");
    await page.locator("aside button[aria-haspopup='menu']").first().click();
    const accountMenu = page.locator("div[role='menu'][aria-label='Tài khoản']");
    await expect(accountMenu).toBeVisible({ timeout: 10_000 });
    const settingsItem = accountMenu.getByRole("menuitem", { name: /Cài đặt/i }).first();
    await expect(settingsItem).toBeVisible();
    await settingsItem.click();
    await page.waitForURL((url) => url.pathname.startsWith("/settings"), { timeout: 15_000 });
    console.log("[Settings via profile popover]:", page.url());
    expect(page.url()).toContain("/settings");

    await page.screenshot({ path: `${artifactsDir}/nav-settings-reachable.png`, fullPage: false });
  });

  test("TC-NAV-04: Route /timeline trực tiếp vẫn hoạt động an toàn (không còn link điều hướng)", async ({ page }) => {
    page.setDefaultTimeout(20_000);
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(`${e.name}: ${e.message}`));

    await page.setViewportSize({ width: 1280, height: 850 });
    await loginAsUser(page);

    const res = await page.goto("/timeline");
    console.log("[/timeline status]:", res?.status());
    expect(res?.status()).toBe(200);
    await page.waitForLoadState("networkidle");

    const h1 = (await page.locator("h1").first().innerText()).trim();
    console.log("[/timeline h1]:", h1);
    expect(h1.length).toBeGreaterThan(0);
    // Trang ký ức tự nhận diện bằng eyebrow "Ký ức" (chỉ trong nội dung trang, không phải nav)
    expect((await page.locator("body").innerText()).toLowerCase()).toMatch(/ký ức/);
    expect(pageErrors).toEqual([]);

    // Trang /timeline không tự thêm link điều hướng về chính nó trong sidebar
    const asideCount = await page.locator("aside nav a[href*='/timeline']").count();
    expect(asideCount).toBe(0);

    await page.screenshot({ path: `${artifactsDir}/nav-timeline-direct-route.png`, fullPage: false });
  });

  test("TC-NAV-05: Không có link chết trong điều hướng (mỗi tab trả 200)", async ({ page }) => {
    await loginAsUser(page);
    for (const tab of [...expectedUserTabs.map((t) => t.href), "/settings", "/timeline"]) {
      const res = await page.request.get(tab);
      console.log(`[GET ${tab}]`, res.status());
      expect(res.status(), `Route ${tab} phải trả 200`).toBe(200);
    }
  });
});
