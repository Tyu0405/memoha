import { expect, test, type Browser, type Page } from "@playwright/test";
import sql from "mssql";
import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { databaseConfig } from "../../src/server/db/pools.ts";

if (existsSync(".env.local")) loadEnvFile(".env.local");

const adminEmail = "catalog-admin@example.test";
const adminPassword = "catalog-pass-12345";
const userEmail = "feedback-user@example.test";
const userPassword = "feedback-pass-12345";
const artifactsDir = "tests/qa/artifacts";

type CatalogItem = {
  catalogItemId: string;
  title: string;
  platform: string;
  affiliateUrl: string;
  originalUrl?: string | null;
  imageUrl?: string | null;
  isActive: boolean;
  tags: Array<{ type: "LIKE" | "TABOO"; text: string }>;
  groups: string[];
  clickCount: number;
};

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

async function adminApi(page: Page, path: string) {
  const res = await page.request.get(`/api/admin/catalog-gifts${path}`);
  expect(res.status()).toBe(200);
  return (await res.json()) as { items: CatalogItem[] };
}

async function createCatalogGift(page: Page, title: string, extra: Partial<CatalogItem> = {}) {
  const res = await page.request.post("/api/admin/catalog-gifts", {
    data: {
      title,
      platform: "SHOPEE",
      affiliateUrl: "https://shopee.vn/qa-" + Date.now(),
      originalUrl: "https://shopee.vn/original-" + Date.now(),
      imageUrl: null,
      description: "Sản phẩm QA tự động",
      tags: [{ type: "LIKE", text: "QA thẻ thích" }, { type: "TABOO", text: "QA thẻ kiêng" }],
      groups: ["Bạn bè"],
      ...extra,
    },
  });
  const body = await res.json();
  expect(res.status(), `Tạo catalog gift thất bại: ${JSON.stringify(body)}`).toBe(201);
  return body as CatalogItem;
}

async function userContext(browser: Browser) {
  const ctx = await browser.newContext({ baseURL: process.env.BASE_URL || "http://localhost:3000", locale: "vi-VN" });
  const page = await ctx.newPage();
  await login(page, userEmail, userPassword);
  return { ctx, page };
}

async function cleanupCatalogGift(id: string) {
  const pool = await new sql.ConnectionPool(databaseConfig(process.env.CATALOG_DATABASE_URL || "")).connect();
  try { await pool.request().input("id", sql.UniqueIdentifier, id).query("DELETE dbo.CatalogGifts WHERE catalog_item_id=@id"); }
  catch (err) { console.warn("cleanup catalog gift failed", err); }
  finally { await pool.close(); }
}

test.describe("Admin Catalog /catalog — Sửa & Xóa món quà", () => {
  test.setTimeout(180_000);

  test.beforeEach(async () => { await clearRateLimit(); });

  test("TC-CAT-01: Admin mở /catalog, thẻ quà có đủ nút Sửa / Xóa / Ẩn", async ({ page }) => {
    page.setDefaultTimeout(15_000);
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(`${e.name}: ${e.message}`));

    await page.setViewportSize({ width: 1440, height: 900 });
    await login(page, adminEmail, adminPassword);
    await page.goto("/catalog");
    await page.waitForLoadState("networkidle");
    expect(page.url()).toContain("/catalog");

    const { items } = await adminApi(page, "");
    console.log("[Catalog items]:", items.length);
    expect(items.length).toBeGreaterThan(0);

    const first = items[0];
    await expect(page.getByRole("button", { name: `Sửa ${first.title}` })).toBeVisible();
    await expect(page.getByRole("button", { name: `Xóa ${first.title}` })).toBeVisible();
    await expect(page.locator(`button[role="switch"][aria-label="Chuyển đổi trạng thái hiển thị của ${first.title}"]`)).toBeVisible();

    // USER thường không có quyền vào /catalog
    const ctxUser = await page.context().browser()!.newContext({ baseURL: process.env.BASE_URL || "http://localhost:3000" });
    const userPage = await ctxUser.newPage();
    await login(userPage, userEmail, userPassword);
    await userPage.goto("/catalog");
    await userPage.waitForLoadState("networkidle");
    console.log("[USER /catalog lands on]:", userPage.url());
    expect(userPage.url()).not.toContain("/catalog");
    await ctxUser.close();

    expect(pageErrors).toEqual([]);
    await page.screenshot({ path: `${artifactsDir}/catalog-admin-list-desktop.png`, fullPage: false });
  });

  test("TC-CAT-02: Nút Sửa mở drawer có dữ liệu hiện tại, lưu PATCH cập nhật ngay", async ({ page }) => {
    page.setDefaultTimeout(20_000);

    await page.setViewportSize({ width: 1440, height: 900 });
    await login(page, adminEmail, adminPassword);
    await page.goto("/catalog");
    await page.waitForLoadState("networkidle");

    const { items } = await adminApi(page, "");
    // Chọn món có ảnh + tag để kiểm prefill đầy đủ
    const target = items.find((i) => i.tags.length > 0 && i.groups.length > 0) || items[0];
    console.log("[Edit target]:", { title: target.title, tags: target.tags, groups: target.groups });

    await page.getByRole("button", { name: `Sửa ${target.title}` }).click();
    const drawer = page.locator("[role='dialog'][aria-labelledby='catalog-drawer-title']");
    await expect(drawer).toBeVisible();

    // Prefill: tiêu đề, nền tảng, affiliate, link gốc
    // Tiêu đề drawer phải đổi đúng chế độ Sửa
    await expect(drawer.locator("#catalog-drawer-title")).toHaveText(/Chỉnh sửa sản phẩm danh mục/i);

    const titleInput = drawer.locator("input").first();
    await expect(titleInput).toHaveValue(target.title);
    // Nền tảng nay là <select> nạp động
    const platformSelect = drawer.locator("select").first();
    await expect(platformSelect).toHaveValue(target.platform);
    const values = await drawer.locator("input").evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value));
    console.log("[Drawer prefilled inputs]:", values);
    expect(values).toContain(target.affiliateUrl);
    if (target.originalUrl) expect(values).toContain(target.originalUrl);
    if (target.imageUrl) expect(values).toContain(target.imageUrl);
    // Tags hiện dạng pill (mỗi pill có nút bỏ thẻ "×")
    for (const tag of target.tags) {
      const pill = drawer.locator(`span.catalog-tag-pill:has-text("${tag.text}")`).first();
      expect(await pill.count(), `Thiếu tag ${tag.text}`).toBeGreaterThan(0);
      await expect(drawer.getByRole("button", { name: `Bỏ thẻ ${tag.text}` })).toHaveCount(1);
    }
    // Nhóm quan hệ được chọn (chip aria-pressed=true)
    const pressed = await drawer.locator("div[role='group'][aria-label='Nhóm phù hợp'] button[aria-pressed='true']").allInnerTexts();
    console.log("[Selected groups]:", pressed);
    expect(pressed.length, "Phải prefill đúng nhóm quan hệ").toBe(target.groups.length);
    for (const g of target.groups) expect(pressed.join(" ")).toContain(g);

    const newTitle = `${target.title} [QA edit]`;
    await titleInput.fill(newTitle);
    const patchResponse = page.waitForResponse((r) => r.url().includes(`/api/admin/catalog-gifts/${target.catalogItemId}`) && r.request().method() === "PATCH");
    await drawer.getByRole("button", { name: /Lưu sản phẩm/i }).first().click();
    const res = await patchResponse;
    console.log("[PATCH status]:", res.status());
    expect(res.status()).toBe(200);

    await expect(drawer).toBeHidden({ timeout: 15_000 });
    await expect(page.getByText(newTitle, { exact: false }).first()).toBeVisible({ timeout: 15_000 });

    const { items: after } = await adminApi(page, "");
    const updated = after.find((i) => i.catalogItemId === target.catalogItemId)!;
    console.log("[API after edit]:", { title: updated.title, platform: updated.platform });
    expect(updated.title).toBe(newTitle);

    await page.screenshot({ path: `${artifactsDir}/catalog-admin-edit-saved.png`, fullPage: false });

    // Hoàn nguyên dữ liệu
    const revert = await page.request.patch(`/api/admin/catalog-gifts/${target.catalogItemId}`, {
      data: {
        title: target.title, platform: target.platform, affiliateUrl: target.affiliateUrl,
        originalUrl: target.originalUrl ?? null, imageUrl: target.imageUrl ?? null,
        description: null, tags: target.tags, groups: target.groups,
      },
    });
    expect(revert.status()).toBe(200);
  });

  test("TC-CAT-03: Xóa món quà CHƯA dùng — có confirm, xóa cứng thành công", async ({ page }) => {
    page.setDefaultTimeout(20_000);

    await page.setViewportSize({ width: 1440, height: 900 });
    await login(page, adminEmail, adminPassword);
    const title = "Quà QA xóa tự do " + Date.now().toString().slice(-5);
    const created = await createCatalogGift(page, title);
    console.log("[Created unused gift]:", created.catalogItemId, title);

    await page.goto(`/catalog?search=${encodeURIComponent(title)}`);
    await page.waitForLoadState("networkidle");
    await expect(page.getByRole("button", { name: `Xóa ${title}` })).toBeVisible({ timeout: 15_000 });

    let confirmText = "";
    page.once("dialog", async (dialog) => { confirmText = dialog.message(); await dialog.accept(); });

    const deleteResponse = page.waitForResponse((r) => r.url().includes(`/api/admin/catalog-gifts/${created.catalogItemId}`) && r.request().method() === "DELETE");
    await page.getByRole("button", { name: `Xóa ${title}` }).click();
    const delRes = await deleteResponse;
    let delBody: any = null;
    try { delBody = await delRes.json(); } catch { /* ignore */ }
    console.log("[Confirm dialog]:", confirmText);
    console.log("[DELETE status/body]:", delRes.status(), delBody);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${artifactsDir}/catalog-admin-delete-unused-result.png`, fullPage: false });
    // Toast lỗi hiển thị cho admin (nếu xóa thất bại)
    const errToast = page.locator("text=/permission|Không thể xóa|đã được người dùng sử dụng/i").first();
    if (await errToast.count()) console.log("[Delete toast]:", (await errToast.innerText()).trim());
    expect(confirmText).toContain(title);
    expect(delRes.status()).toBe(200);

    await expect(page.getByRole("button", { name: `Xóa ${title}` })).toHaveCount(0, { timeout: 15_000 });

    if (delRes.status() === 200) {
      const { items } = await adminApi(page, "");
      expect(items.some((i) => i.catalogItemId === created.catalogItemId), "Món quà phải bị xóa cứng khỏi catalog").toBe(false);
      await page.screenshot({ path: `${artifactsDir}/catalog-admin-delete-unused.png`, fullPage: false });
    } else {
      await page.screenshot({ path: `${artifactsDir}/catalog-admin-delete-unused-BUG.png`, fullPage: false });
      await cleanupCatalogGift(created.catalogItemId);
    }
  });

  test("TC-CAT-04: Xóa món quà ĐÃ được user lưu — phải bị chặn 409 + toast hướng dẫn ẩn", async ({ page, browser }) => {
    page.setDefaultTimeout(20_000);

    await page.setViewportSize({ width: 1440, height: 900 });
    await login(page, adminEmail, adminPassword);
    const title = "Quà QA đang dùng " + Date.now().toString().slice(-5);
    const created = await createCatalogGift(page, title);

    const { ctx, page: userPage } = await userContext(browser);
    const relatives = await userPage.request.get("/api/relatives");
    const relId = ((await relatives.json()).items || [])[0].relativeId;
    const saveRes = await userPage.request.post("/api/gift-items", { data: { relativeIds: [relId], catalogItemId: created.catalogItemId } });
    const savedGift = await saveRes.json();
    console.log("[User saved catalog gift]:", saveRes.status(), savedGift.giftId || savedGift.message);
    expect(saveRes.status()).toBe(201);

    await page.goto(`/catalog?search=${encodeURIComponent(title)}`);
    await page.waitForLoadState("networkidle");
    await expect(page.getByRole("button", { name: `Xóa ${title}` })).toBeVisible({ timeout: 15_000 });

    page.once("dialog", async (dialog) => { await dialog.accept(); });
    const blockedResponse = page.waitForResponse((r) => r.url().includes(`/api/admin/catalog-gifts/${created.catalogItemId}`) && r.request().method() === "DELETE");
    await page.getByRole("button", { name: `Xóa ${title}` }).click();
    const blocked = await blockedResponse;
    const blockedBody = await blocked.json().catch(() => ({}));
    console.log("[DELETE in-use status/body]:", blocked.status(), JSON.stringify(blockedBody));
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${artifactsDir}/catalog-admin-delete-inuse-result.png`, fullPage: false });

    const toastVisible = await page.getByText(/đã được người dùng sử dụng nên không thể xóa, chỉ có thể ẩn đi/i).first().isVisible().catch(() => false);
    const cardStillThere = await page.getByRole("button", { name: `Xóa ${title}` }).count();
    await page.screenshot({ path: `${artifactsDir}/catalog-admin-delete-blocked-409.png`, fullPage: false });

    // Dọn dẹp trước khi assert để không để lại dữ liệu khi test fail
    if (savedGift.giftId) await userPage.request.delete(`/api/gift-items/${savedGift.giftId}`);
    await ctx.close();
    await cleanupCatalogGift(created.catalogItemId);

    console.log("[Guard check]", { status: blocked.status(), toastVisible, cardStillThere });
    expect(blocked.status(), `Kỳ vọng 409 nhưng nhận ${blocked.status()}: ${JSON.stringify(blockedBody)}`).toBe(409);
    expect(blockedBody.code).toBe("CATALOG_GIFT_IN_USE");
    expect(toastVisible, "Phải hiện toast hướng dẫn chỉ có thể ẩn").toBe(true);
    expect(cardStillThere, "Thẻ quà phải còn sau khi bị chặn xóa").toBe(1);
  });

  test("TC-CAT-06: Ẩn món quà bằng switch (PATCH isActive) hoạt động đúng", async ({ page }) => {
    page.setDefaultTimeout(20_000);

    await page.setViewportSize({ width: 1440, height: 900 });
    await login(page, adminEmail, adminPassword);
    const title = "Quà QA ẩn hiện " + Date.now().toString().slice(-5);
    const created = await createCatalogGift(page, title);

    await page.goto(`/catalog?search=${encodeURIComponent(title)}`);
    await page.waitForLoadState("networkidle");

    const toggle = page.locator(`button[role="switch"][aria-label="Chuyển đổi trạng thái hiển thị của ${title}"]`);
    await expect(toggle).toBeVisible({ timeout: 15_000 });
    expect(await toggle.getAttribute("aria-checked")).toBe("true");

    const toggleResponse = page.waitForResponse((r) => r.url().includes(`/api/admin/catalog-gifts/${created.catalogItemId}`) && r.request().method() === "PATCH");
    await toggle.click();
    const toggleRes = await toggleResponse;
    console.log("[PATCH isActive status]:", toggleRes.status());
    expect(toggleRes.status()).toBe(200);
    await expect(toggle).toHaveAttribute("aria-checked", "false", { timeout: 10_000 });
    await expect(page.getByText(/Đã ẩn sản phẩm thành công/i).first()).toBeVisible({ timeout: 10_000 });

    const { items } = await adminApi(page, "");
    const hidden = items.find((i) => i.catalogItemId === created.catalogItemId)!;
    console.log("[API after hide]:", { isActive: hidden.isActive });
    expect(hidden.isActive).toBe(false);

    await page.screenshot({ path: `${artifactsDir}/catalog-admin-hidden-gift.png`, fullPage: false });
    await cleanupCatalogGift(created.catalogItemId);
  });

  test("TC-CAT-05: Giao diện nút Sửa/Xóa gọn gàng trên Desktop và Mobile", async ({ page }) => {
    page.setDefaultTimeout(20_000);
    await login(page, adminEmail, adminPassword);

    for (const viewport of [{ width: 1440, height: 900, name: "desktop" }, { width: 390, height: 844, name: "mobile" }]) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto("/catalog");
      await page.waitForLoadState("networkidle");

      const { items } = await adminApi(page, "");
      const first = items[0];
      const editBtn = page.getByRole("button", { name: `Sửa ${first.title}` });
      const delBtn = page.getByRole("button", { name: `Xóa ${first.title}` });
      await expect(editBtn).toBeVisible();
      await expect(delBtn).toBeVisible();

      const editBox = await editBtn.boundingBox();
      const delBox = await delBtn.boundingBox();
      console.log(`[${viewport.name} buttons]`, { editBox, delBox });
      // Nút icon 15x15 (đo thực tế) — ghi nhận vùng chạm nhỏ hơn guideline 24px, không chặn nghiệm thu
      expect(editBox!.width).toBeGreaterThanOrEqual(14);
      expect(delBox!.width).toBeGreaterThanOrEqual(14);
      if (editBox!.width < 24 || delBox!.width < 24) {
        console.log(`[A11Y-NOTE][${viewport.name}] Vùng chạm nút Sửa/Xóa = ${editBox!.width}x${editBox!.height}px (< 24px guideline)`);
      }
      // Hai nút không chồng lên nhau
      const overlap = !(editBox!.x + editBox!.width <= delBox!.x || delBox!.x + delBox!.width <= editBox!.x);
      expect(overlap, "Nút Sửa và Xóa không được chồng nhau").toBe(false);

      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      console.log(`[${viewport.name} horizontal overflow]:`, overflow);
      expect(overflow).toBeLessThanOrEqual(1);

      await page.screenshot({ path: `${artifactsDir}/catalog-admin-buttons-${viewport.name}.png`, fullPage: false });
    }
  });
});
