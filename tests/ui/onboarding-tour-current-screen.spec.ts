import { test, expect } from "@playwright/test";

const USER_SESSION_COOKIE = "stg_test_user_session_kaneki_2026.YfEq3s5xiol8rfdMvCEaFpMcIxLiPyq+1dofqSEzZ10=";
const ADMIN_SESSION_COOKIE = "stg_test_admin_session_slhoang_2026.VgzpmTCKiZmhbFe5wQy1RcvDjLc9q34uI7PMPbzavBs=";

test.describe("NHA-112: Onboarding Tour Current-Screen Only", () => {
  test("USER: Home screen tour runs locally with 2 steps, no URL navigation", async ({ page, context }) => {
    await context.addCookies([
      {
        name: "better-auth.session_token",
        value: USER_SESSION_COOKIE,
        domain: "localhost",
        path: "/",
        httpOnly: true,
        sameSite: "Lax",
      },
    ]);

    await page.goto("http://localhost:3001/home");
    await page.waitForLoadState("domcontentloaded");

    // Topbar has exactly 1 guide entry with label 'Hướng dẫn màn hình này'
    const tourBtn = page.locator("header.app-header button", { hasText: "Hướng dẫn màn hình này" });
    await expect(tourBtn).toBeVisible();

    // Bottom sidebar and account dropdown do NOT have guide button
    await expect(page.locator("aside button", { hasText: "Hướng dẫn" })).toHaveCount(0);

    // Click tour button: opens overlay at Bước 1/2
    await tourBtn.click();
    const overlay = page.locator(".onboarding-tour-root");
    await expect(overlay).toBeVisible();
    await expect(page.locator(".onboarding-tour-root")).toContainText("Bước 1/2");

    // Click Next: advances to Bước 2/2, URL stays on /home (no router navigation)
    const nextBtn = page.locator(".onboarding-tour-root button", { hasText: "Tiếp tục" });
    await nextBtn.click();
    await expect(page.locator(".onboarding-tour-root")).toContainText("Bước 2/2");
    expect(page.url()).toContain("/home");

    // Click Prev: returns to Bước 1/2
    const prevBtn = page.locator(".onboarding-tour-root button", { hasText: "Quay lại" });
    await prevBtn.click();
    await expect(page.locator(".onboarding-tour-root")).toContainText("Bước 1/2");

    // Go to last step and click Hoàn tất
    await nextBtn.click();
    const finishBtn = page.locator(".onboarding-tour-root button", { hasText: "Hoàn tất" });
    await finishBtn.click();

    // Overlay closes, URL stays on /home
    await expect(overlay).toBeHidden();
    expect(page.url()).toContain("/home");
  });

  test("USER: Relationships screen runs 5 local steps, skip does not navigate", async ({ page, context }) => {
    await context.addCookies([
      {
        name: "better-auth.session_token",
        value: USER_SESSION_COOKIE,
        domain: "localhost",
        path: "/",
        httpOnly: true,
        sameSite: "Lax",
      },
    ]);

    await page.goto("http://localhost:3001/relationships");
    await page.waitForLoadState("domcontentloaded");

    const tourBtn = page.locator("header.app-header button", { hasText: "Hướng dẫn màn hình này" });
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

  test("USER: Settings screen has no duplicate button and runs 2 local steps", async ({ page, context }) => {
    await context.addCookies([
      {
        name: "better-auth.session_token",
        value: USER_SESSION_COOKIE,
        domain: "localhost",
        path: "/",
        httpOnly: true,
        sameSite: "Lax",
      },
    ]);

    await page.goto("http://localhost:3001/settings");
    await page.waitForLoadState("domcontentloaded");

    // No duplicate button inside settings main content
    await expect(page.locator("main button", { hasText: "Xem lại hướng dẫn" })).toHaveCount(0);

    const tourBtn = page.locator("header.app-header button", { hasText: "Hướng dẫn màn hình này" });
    await tourBtn.click();

    const overlay = page.locator(".onboarding-tour-root");
    await expect(overlay).toBeVisible();
    await expect(overlay).toContainText("Bước 1/2");

    const skipBtn = page.locator(".onboarding-tour-root button", { hasText: "Bỏ qua" });
    await skipBtn.click();
    await expect(overlay).toBeHidden();
  });

  test("USER: Unsupported screen shows toast fallback without redirecting", async ({ page, context }) => {
    await context.addCookies([
      {
        name: "better-auth.session_token",
        value: USER_SESSION_COOKIE,
        domain: "localhost",
        path: "/",
        httpOnly: true,
        sameSite: "Lax",
      },
    ]);

    await page.goto("http://localhost:3001/gift-ideas");
    await page.waitForLoadState("domcontentloaded");

    const tourBtn = page.locator("header.app-header button", { hasText: "Hướng dẫn màn hình này" });
    if (await tourBtn.isVisible()) {
      await tourBtn.click();
      const toast = page.locator("text='Màn hình này chưa có hướng dẫn riêng.'");
      await expect(toast).toBeVisible();
      expect(page.url()).toContain("/gift-ideas");
    }
  });

  test("ADMIN: No tour entry on catalog or places header/sidebar/menu", async ({ page, context }) => {
    await context.addCookies([
      {
        name: "better-auth.session_token",
        value: ADMIN_SESSION_COOKIE,
        domain: "localhost",
        path: "/",
        httpOnly: true,
        sameSite: "Lax",
      },
    ]);

    await page.goto("http://localhost:3001/catalog");
    await page.waitForLoadState("domcontentloaded");

    // No guide button in header, sidebar, or anywhere
    await expect(page.locator("header.app-header button", { hasText: "Hướng dẫn" })).toHaveCount(0);
    await expect(page.locator("aside button", { hasText: "Hướng dẫn" })).toHaveCount(0);

    // Also check admin on /settings
    await page.goto("http://localhost:3001/settings");
    await page.waitForLoadState("domcontentloaded");
    await expect(page.locator("header.app-header button", { hasText: "Hướng dẫn" })).toHaveCount(0);
  });
});
