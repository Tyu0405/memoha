import { test, expect, type Page, type BrowserContext } from "@playwright/test";

// Credentials must be provided via environment variables (never hardcoded in source)
const USER_SESSION_COOKIE = process.env.E2E_USER_SESSION_COOKIE;
const ADMIN_SESSION_COOKIE = process.env.E2E_ADMIN_SESSION_COOKIE;
const BASE_URL = process.env.PERF_BASE_URL || "http://localhost:3001";

async function setupUserAuth(context: BrowserContext, page: Page, targetPath: string): Promise<void> {
  test.skip(
    !USER_SESSION_COOKIE,
    "Requires E2E_USER_SESSION_COOKIE environment variable to run authenticated browser tests against live server"
  );

  const domain = new URL(BASE_URL).hostname;
  await context.addCookies([
    {
      name: "better-auth.session_token",
      value: USER_SESSION_COOKIE!,
      domain,
      path: "/",
      httpOnly: true,
      sameSite: "Lax",
    },
  ]);

  await page.goto(`${BASE_URL}${targetPath}`);
  await page.waitForLoadState("domcontentloaded");

  // Strict assertion: must not be redirected to /login
  await expect(page).not.toHaveURL(/\/login/);
}

async function setupAdminAuth(context: BrowserContext, page: Page, targetPath: string): Promise<void> {
  test.skip(
    !ADMIN_SESSION_COOKIE,
    "Requires E2E_ADMIN_SESSION_COOKIE environment variable to run authenticated browser tests against live server"
  );

  const domain = new URL(BASE_URL).hostname;
  await context.addCookies([
    {
      name: "better-auth.session_token",
      value: ADMIN_SESSION_COOKIE!,
      domain,
      path: "/",
      httpOnly: true,
      sameSite: "Lax",
    },
  ]);

  await page.goto(`${BASE_URL}${targetPath}`);
  await page.waitForLoadState("domcontentloaded");

  // Strict assertion: must reach admin page and not be redirected to /login
  await expect(page).not.toHaveURL(/\/login/);
  await expect(page).toHaveURL(/\/catalog$/);
}

test.describe("NHA-112: Onboarding Tour Current-Screen Only (Remediated)", () => {
  // 1. Home / Dashboard (2 steps)
  test("USER: Home screen tour runs locally with 2 steps, no URL navigation", async ({ page, context }) => {
    await setupUserAuth(context, page, "/home");

    const tourBtn = page.locator("header.app-header button", { hasText: "Hướng dẫn màn hình này" });
    await expect(tourBtn).toBeVisible();
    await expect(page.locator("aside button", { hasText: "Hướng dẫn" })).toHaveCount(0);

    await tourBtn.click();
    const overlay = page.locator(".onboarding-tour-root");
    await expect(overlay).toBeVisible();
    await expect(overlay).toContainText("Bước 1/2");

    const nextBtn = page.locator(".onboarding-tour-root button", { hasText: "Tiếp tục" });
    await nextBtn.click();
    await expect(overlay).toContainText("Bước 2/2");
    expect(page.url()).toContain("/home");

    const finishBtn = page.locator(".onboarding-tour-root button", { hasText: "Hoàn tất" });
    await finishBtn.click();
    await expect(overlay).toBeHidden();
    expect(page.url()).toContain("/home");
  });

  // 2. Relationships (5 steps)
  test("USER: Relationships screen runs 5 local steps, skip does not navigate", async ({ page, context }) => {
    await setupUserAuth(context, page, "/relationships");

    const tourBtn = page.locator("header.app-header button", { hasText: "Hướng dẫn màn hình này" });
    await expect(tourBtn).toBeVisible();
    await tourBtn.click();

    const overlay = page.locator(".onboarding-tour-root");
    await expect(overlay).toBeVisible();
    await expect(overlay).toContainText("Bước 1/5");

    const nextBtn = page.locator(".onboarding-tour-root button", { hasText: "Tiếp tục" });
    await nextBtn.click();
    await expect(overlay).toContainText("Bước 2/5");
    expect(page.url()).toContain("/relationships");

    const skipBtn = page.locator(".onboarding-tour-root button", { hasText: "Bỏ qua" });
    await skipBtn.click();
    await expect(overlay).toBeHidden();
    expect(page.url()).toContain("/relationships");
  });

  // 3. Interactions (3 steps)
  test("USER: Interactions screen runs 3 local steps", async ({ page, context }) => {
    await setupUserAuth(context, page, "/interactions");

    const tourBtn = page.locator("header.app-header button", { hasText: "Hướng dẫn màn hình này" });
    await expect(tourBtn).toBeVisible();
    await tourBtn.click();

    const overlay = page.locator(".onboarding-tour-root");
    await expect(overlay).toBeVisible();
    await expect(overlay).toContainText("Bước 1/3");

    const nextBtn = page.locator(".onboarding-tour-root button", { hasText: "Tiếp tục" });
    await nextBtn.click();
    await expect(overlay).toContainText("Bước 2/3");

    const skipBtn = page.locator(".onboarding-tour-root button", { hasText: "Bỏ qua" });
    await skipBtn.click();
    await expect(overlay).toBeHidden();
    expect(page.url()).toContain("/interactions");
  });

  // 4. Events (2 steps)
  test("USER: Events screen runs 2 local steps", async ({ page, context }) => {
    await setupUserAuth(context, page, "/events");

    const tourBtn = page.locator("header.app-header button", { hasText: "Hướng dẫn màn hình này" });
    await expect(tourBtn).toBeVisible();
    await tourBtn.click();

    const overlay = page.locator(".onboarding-tour-root");
    await expect(overlay).toBeVisible();
    await expect(overlay).toContainText("Bước 1/2");

    const skipBtn = page.locator(".onboarding-tour-root button", { hasText: "Bỏ qua" });
    await skipBtn.click();
    await expect(overlay).toBeHidden();
    expect(page.url()).toContain("/events");
  });

  // 5. Gifts Ideas screen (2 steps)
  test("USER: Gifts ideas screen runs 2 local steps", async ({ page, context }) => {
    await setupUserAuth(context, page, "/gifts?tab=ideas");

    const tourBtn = page.locator("header.app-header button", { hasText: "Hướng dẫn màn hình này" });
    await expect(tourBtn).toBeVisible();
    await tourBtn.click();

    const overlay = page.locator(".onboarding-tour-root");
    await expect(overlay).toBeVisible();
    await expect(overlay).toContainText("Bước 1/2");

    const skipBtn = page.locator(".onboarding-tour-root button", { hasText: "Bỏ qua" });
    await skipBtn.click();
    await expect(overlay).toBeHidden();
    expect(page.url()).toContain("/gifts");
  });

  // 6. Gifts Board screen (2 steps)
  test("USER: Gifts board screen runs 2 local steps", async ({ page, context }) => {
    await setupUserAuth(context, page, "/gifts/board");

    const tourBtn = page.locator("header.app-header button", { hasText: "Hướng dẫn màn hình này" });
    await expect(tourBtn).toBeVisible();
    await tourBtn.click();

    const overlay = page.locator(".onboarding-tour-root");
    await expect(overlay).toBeVisible();
    await expect(overlay).toContainText("Bước 1/2");

    const skipBtn = page.locator(".onboarding-tour-root button", { hasText: "Bỏ qua" });
    await skipBtn.click();
    await expect(overlay).toBeHidden();
    expect(page.url()).toContain("/gifts");
  });

  // 7. Places screen (3 steps)
  test("USER: Places screen runs 3 local steps", async ({ page, context }) => {
    await setupUserAuth(context, page, "/places");

    const tourBtn = page.locator("header.app-header button", { hasText: "Hướng dẫn màn hình này" });
    await expect(tourBtn).toBeVisible();
    await tourBtn.click();

    const overlay = page.locator(".onboarding-tour-root");
    await expect(overlay).toBeVisible();
    await expect(overlay).toContainText("Bước 1/3");

    const skipBtn = page.locator(".onboarding-tour-root button", { hasText: "Bỏ qua" });
    await skipBtn.click();
    await expect(overlay).toBeHidden();
    expect(page.url()).toContain("/places");
  });

  // 8. Settings screen (2 steps)
  test("USER: Settings screen has no duplicate button and runs 2 local steps", async ({ page, context }) => {
    await setupUserAuth(context, page, "/settings");

    // No duplicate button inside settings main content
    await expect(page.locator("main button", { hasText: "Xem lại hướng dẫn" })).toHaveCount(0);

    const tourBtn = page.locator("header.app-header button", { hasText: "Hướng dẫn màn hình này" });
    await expect(tourBtn).toBeVisible();
    await tourBtn.click();

    const overlay = page.locator(".onboarding-tour-root");
    await expect(overlay).toBeVisible();
    await expect(overlay).toContainText("Bước 1/2");

    const skipBtn = page.locator(".onboarding-tour-root button", { hasText: "Bỏ qua" });
    await skipBtn.click();
    await expect(overlay).toBeHidden();
  });

  // 9. Unsupported screen (toast fallback without redirect)
  test("USER: Unsupported screen shows toast fallback without redirecting", async ({ page, context }) => {
    await setupUserAuth(context, page, "/gift-ideas");

    // Strictly assert we are on /gift-ideas and logged in (not /login)
    expect(page.url()).toContain("/gift-ideas");

    const tourBtn = page.locator("header.app-header button", { hasText: "Hướng dẫn màn hình này" });
    await expect(tourBtn).toBeVisible();
    await tourBtn.click();

    const toast = page.locator("text='Màn hình này chưa có hướng dẫn riêng.'");
    await expect(toast).toBeVisible();
    expect(page.url()).toContain("/gift-ideas");
  });

  // 10. Admin absence (catalog and settings have no tour buttons)
  test("ADMIN: No tour entry on catalog or places header/sidebar/menu", async ({ page, context }) => {
    await setupAdminAuth(context, page, "/catalog");

    // Strictly asserted: page is on /catalog, not /login
    await expect(page).toHaveURL(/\/catalog$/);

    // No guide button in header, sidebar, or anywhere
    await expect(page.locator("header.app-header button", { hasText: "Hướng dẫn" })).toHaveCount(0);
    await expect(page.locator("aside button", { hasText: "Hướng dẫn" })).toHaveCount(0);

    // Also check admin on /settings
    await page.goto(`${BASE_URL}/settings`);
    await page.waitForLoadState("domcontentloaded");
    await expect(page).not.toHaveURL(/\/login/);
    await expect(page.locator("header.app-header button", { hasText: "Hướng dẫn" })).toHaveCount(0);
  });
});
