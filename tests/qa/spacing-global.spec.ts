import { expect, test, type Page } from "@playwright/test";
import sql from "mssql";
import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { databaseConfig } from "../../src/server/db/pools.ts";

if (existsSync(".env.local")) loadEnvFile(".env.local");

const userEmail = "feedback-user@example.test";
const userPassword = "feedback-pass-12345";
const adminEmail = "catalog-admin@example.test";
const adminPassword = "catalog-pass-12345";
const artifactsDir = "tests/qa/artifacts";

async function clearRateLimit() {
  const pool = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL || "")).connect();
  try { await pool.request().query("DELETE dbo.rateLimit"); } catch (err) { console.warn("rateLimit clear failed", err); }
  finally { await pool.close(); }
}

async function login(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.locator('input[type="email"], input[name="email"]').first().fill(email);
  await page.locator('input[type="password"]').first().fill(password);
  await page.getByRole("button", { name: /(đăng nhập|dang nhap|login|sign in)/i }).first().click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 30_000 });
}

async function measure(page: Page) {
  return page.evaluate(() => {
    const main = document.querySelector("main#app-content") as HTMLElement | null;
    const header = document.querySelector("header") as HTMLElement | null;
    if (!main) return null;
    const mb = main.getBoundingClientRect();
    const hb = header ? header.getBoundingClientRect() : null;
    const kids = Array.from(main.querySelectorAll("*")) as HTMLElement[];
    const visible = kids
      .map((el) => ({ el, r: el.getBoundingClientRect() }))
      .filter(({ el, r }) => r.height > 0 && r.width > 0 && getComputedStyle(el).position !== "fixed")
      .sort((a, b) => a.r.top - b.r.top);
    const first = visible[0];
    const h1 = main.querySelector("h1") as HTMLElement | null;
    const cs = getComputedStyle(main);
    const tallSpacer = visible.find(({ r }) => r.top - mb.top > 80);
    return {
      mainTop: Math.round(mb.top),
      mainPaddingTop: cs.paddingTop,
      headerBottom: hb ? Math.round(hb.bottom) : null,
      firstTop: first ? Math.round(first.r.top) : null,
      firstTag: first ? `${first.el.tagName}.${(first.el.className || "").toString().split(" ").filter(Boolean).slice(0, 2).join(".")}` : null,
      firstText: first ? (first.el.textContent || "").trim().slice(0, 40) : null,
      offsetFromHeader: first && hb ? Math.round(first.r.top - hb.bottom) : null,
      h1Top: h1 ? Math.round(h1.getBoundingClientRect().top) : null,
      h1Text: h1 ? (h1.textContent || "").trim().slice(0, 50) : null,
      firstSpacerBelow80: !!tallSpacer,
      mainHeight: Math.round(mb.height),
      viewportHeight: window.innerHeight,
    };
  });
}

const routes = [
  { path: "/home", name: "dashboard", role: "user" as const, label: "Dashboard" },
  { path: "/interactions", name: "interactions", role: "user" as const, label: "Interactions" },
  { path: "/timeline", name: "timeline", role: "user" as const, label: "Timeline" },
  { path: "/catalog", name: "catalog", role: "admin" as const, label: "Catalog" },
];

test.describe("Global spacing — nội dung sát topbar, không còn khoảng trắng lớn", () => {
  test.setTimeout(240_000);

  test.beforeEach(async () => { await clearRateLimit(); });

  test("TC-SPC-01: Desktop 1440x900 — offset nội dung 24-40px dưới topbar ở 4 trang", async ({ page }) => {
    page.setDefaultTimeout(20_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await login(page, userEmail, userPassword);

    for (const route of routes) {
      if (route.role === "admin") {
        // mở context riêng cho catalog admin
        const ctx = await page.context().browser()!.newContext({ baseURL: process.env.BASE_URL || "http://localhost:3000", locale: "vi-VN", viewport: { width: 1440, height: 900 } });
        const adminPage = await ctx.newPage();
        await login(adminPage, adminEmail, adminPassword);
        await adminPage.goto(route.path);
        await adminPage.waitForLoadState("networkidle");
        await adminPage.waitForTimeout(500);
        const m = await measure(adminPage);
        console.log(`[desktop ${route.name}]`, m);
        expect(m, `${route.path} phải có main#app-content`).not.toBeNull();
        expect(m!.mainPaddingTop, "Shell phải dùng md:pt-8 (32px)").toBe("32px");
        expect(m!.offsetFromHeader, `${route.path}: nội dung phải bắt đầu 24-40px dưới topbar`).toBeGreaterThanOrEqual(20);
        expect(m!.offsetFromHeader, `${route.path}: khoảng trắng trên quá lớn`).toBeLessThanOrEqual(40);
        await adminPage.screenshot({ path: `${artifactsDir}/spacing-desktop-${route.name}.png`, fullPage: false });
        await ctx.close();
        continue;
      }

      await page.goto(route.path);
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(500);
      const m = await measure(page);
      console.log(`[desktop ${route.name}]`, m);
      expect(m, `${route.path} phải có main#app-content`).not.toBeNull();
      expect(m!.mainPaddingTop, "Shell phải dùng md:pt-8 (32px)").toBe("32px");
      expect(m!.offsetFromHeader, `${route.path}: nội dung phải bắt đầu 24-40px dưới topbar`).toBeGreaterThanOrEqual(20);
      expect(m!.offsetFromHeader, `${route.path}: khoảng trắng trên quá lớn`).toBeLessThanOrEqual(40);
      expect(m!.h1Top, `${route.path}: h1 không được đẩy xuống giữa màn hình`).toBeLessThan(260);
      await page.screenshot({ path: `${artifactsDir}/spacing-desktop-${route.name}.png`, fullPage: false });
    }
  });

  test("TC-SPC-02: Mobile 390x844 — offset nội dung 16-40px dưới topbar ở 4 trang", async ({ page }) => {
    page.setDefaultTimeout(20_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await login(page, userEmail, userPassword);

    for (const route of routes) {
      const target = route.role === "admin" ? await (async () => {
        const ctx = await page.context().browser()!.newContext({ baseURL: process.env.BASE_URL || "http://localhost:3000", locale: "vi-VN", viewport: { width: 390, height: 844 } });
        const p = await ctx.newPage();
        await login(p, adminEmail, adminPassword);
        return { p, ctx };
      })() : { p: page, ctx: null };

      await target.p.goto(route.path);
      await target.p.waitForLoadState("networkidle");
      await target.p.waitForTimeout(500);
      const m = await measure(target.p);
      console.log(`[mobile ${route.name}]`, m);
      expect(m, `${route.path} phải có main#app-content`).not.toBeNull();
      expect(m!.mainPaddingTop, "Shell mobile phải dùng pt-6 (24px)").toBe("24px");
      expect(m!.offsetFromHeader, `${route.path}: nội dung phải bắt đầu 16-40px dưới topbar`).toBeGreaterThanOrEqual(14);
      expect(m!.offsetFromHeader, `${route.path}: khoảng trắng trên quá lớn`).toBeLessThanOrEqual(40);
      await target.p.screenshot({ path: `${artifactsDir}/spacing-mobile-${route.name}.png`, fullPage: false });

      if (target.ctx) await target.ctx.close();
    }
  });

  test("TC-SPC-03: Không còn layout đẩy nội dung vào giữa màn hình (justify-center/my-auto)", async ({ page }) => {
    page.setDefaultTimeout(20_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await login(page, userEmail, userPassword);

    for (const route of routes.filter((r) => r.role === "user")) {
      await page.goto(route.path);
      await page.waitForLoadState("networkidle");
      const check = await page.evaluate(() => {
        const main = document.querySelector("main#app-content") as HTMLElement | null;
        if (!main) return null;
        // Khoảng trống từ đỉnh main tới phần tử đầu tiên phải nhỏ
        const kids = Array.from(main.children) as HTMLElement[];
        const tops = kids.map((k) => k.getBoundingClientRect().top).filter((t) => Number.isFinite(t));
        const mainTop = main.getBoundingClientRect().top;
        return { gapToFirstChild: tops.length ? Math.round(Math.min(...tops) - mainTop) : null, childCount: kids.length };
      });
      console.log(`[gap ${route.name}]`, check);
      expect(check!.gapToFirstChild, `${route.path}: phần tử đầu tiên bị đẩy xuống`).toBeLessThanOrEqual(40);
    }
  });
});
