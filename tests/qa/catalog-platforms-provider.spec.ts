import { expect, test, type Page } from "@playwright/test";
import sql from "mssql";
import { readFileSync, existsSync, writeFileSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { databaseConfig } from "../../src/server/db/pools.ts";

if (existsSync(".env.local")) loadEnvFile(".env.local");

const adminEmail = "catalog-admin@example.test";
const adminPassword = "catalog-pass-12345";
const artifactsDir = "tests/qa/artifacts";
const pngFixture = "tests/qa/fixtures/qa-upload-gift.png";

type Platform = { code: string; name: string; isActive: boolean; giftCount: number };
type CatalogRow = { catalogItemId: string; title: string; platform: string; provider?: string | null; imageUrl?: string | null; affiliateUrl: string; isActive: boolean };

async function clearRateLimit() {
  const pool = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL || "")).connect();
  try { await pool.request().query("DELETE dbo.rateLimit"); } catch (err) { console.warn("rateLimit clear failed", err); }
  finally { await pool.close(); }
}

async function login(page: Page) {
  await page.goto("/login");
  await page.locator('input[type="email"], input[name="email"]').first().fill(adminEmail);
  await page.locator('input[type="password"]').first().fill(adminPassword);
  await page.getByRole("button", { name: /(đăng nhập|dang nhap|login|sign in)/i }).first().click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 30_000 });
}

async function platforms(page: Page): Promise<Platform[]> {
  const res = await page.request.get("/api/admin/catalog-platforms");
  expect(res.status()).toBe(200);
  return (await res.json()).items as Platform[];
}

async function catalog(page: Page): Promise<CatalogRow[]> {
  const res = await page.request.get("/api/admin/catalog-gifts");
  expect(res.status()).toBe(200);
  return (await res.json()).items as CatalogRow[];
}

async function deleteGiftApi(page: Page, id: string) {
  const r = await page.request.delete(`/api/admin/catalog-gifts/${id}`);
  return r.status();
}

test.describe("Admin Catalog — Quản lý nền tảng, Provider, Upload ảnh", () => {
  test.setTimeout(240_000);

  test.beforeEach(async () => { await clearRateLimit(); });

  test("TC-PLAT-01: Modal 'Quản lý nền tảng' — xem, thêm, đổi tên, ẩn, xóa", async ({ page }) => {
    page.setDefaultTimeout(20_000);
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(`${e.name}: ${e.message}`));

    await page.setViewportSize({ width: 1440, height: 900 });
    await login(page);
    await page.goto("/catalog");
    await page.waitForLoadState("networkidle");

    await page.getByRole("button", { name: /Quản lý nền tảng/i }).click();
    const modal = page.locator("[role='dialog'][aria-labelledby='platform-manager-title']");
    await expect(modal).toBeVisible();
    await expect(modal.locator("#platform-manager-title")).toHaveText(/Quản lý nền tảng/i);

    const before = await platforms(page);
    console.log("[Platforms seeded]:", before.map((p) => `${p.code}:${p.name}:${p.giftCount}`));
    expect(before.length).toBeGreaterThan(0);
    for (const p of before.slice(0, 3)) {
      await expect(modal.getByText(p.name, { exact: true }).first()).toBeVisible();
      await expect(modal.getByText(new RegExp(`${p.code}.*quà`)).first()).toBeVisible();
    }
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${artifactsDir}/catalog-platform-manager-desktop.png`, fullPage: false });

    // Thêm nền tảng mới
    const code = "QAPL" + Date.now().toString().slice(-5);
    const name = "QA Nền tảng " + code.slice(-3);
    await modal.getByLabel(/Mã nền tảng/i).fill(code);
    await modal.getByLabel(/Tên nền tảng/i).fill(name);
    const createRes = page.waitForResponse((r) => r.url().includes("/api/admin/catalog-platforms") && r.request().method() === "POST");
    await modal.getByRole("button", { name: /Thêm nền tảng/i }).click();
    expect((await createRes).status()).toBe(201);
    await expect(modal.getByText(name, { exact: true }).first()).toBeVisible({ timeout: 15_000 });
    console.log("[Platform created]:", code, name);

    // Đổi tên
    const row = modal.locator("li", { hasText: name }).first();
    await row.getByRole("button", { name: /Đổi tên/i }).click();
    const renamed = name + " (đổi)";
    await modal.getByLabel(/Tên nền tảng/i).fill(renamed);
    const patchRes = page.waitForResponse((r) => r.url().includes(`/api/admin/catalog-platforms/${code}`) && r.request().method() === "PATCH");
    await modal.getByRole("button", { name: /Lưu tên/i }).click();
    expect((await patchRes).status()).toBe(200);
    await expect(modal.getByText(renamed, { exact: true }).first()).toBeVisible({ timeout: 15_000 });

    // Ẩn
    const renamedRow = modal.locator("li", { hasText: renamed }).first();
    await renamedRow.getByRole("button", { name: /^Ẩn$/ }).click();
    await expect(modal.getByText(new RegExp(`${code}.*Đang ẩn`)).first()).toBeVisible({ timeout: 15_000 });
    let list = await platforms(page);
    expect(list.find((p) => p.code === code)?.isActive).toBe(false);

    // Hiện lại rồi xóa (chưa gắn quà nào)
    await renamedRow.getByRole("button", { name: /^Hiện$/ }).click();
    await expect(modal.getByText(new RegExp(`${code}.*Đang hiện`)).first()).toBeVisible({ timeout: 15_000 });

    let confirmText = "";
    page.once("dialog", async (d) => { confirmText = d.message(); await d.accept(); });
    const delRes = page.waitForResponse((r) => r.url().includes(`/api/admin/catalog-platforms/${code}`) && r.request().method() === "DELETE");
    await renamedRow.getByRole("button", { name: /^Xóa$/ }).click();
    const delStatus = (await delRes).status();
    console.log("[Delete platform]", { confirmText, delStatus });
    expect(confirmText).toContain(renamed);
    expect(delStatus).toBe(200);
    await expect(modal.getByText(renamed, { exact: true })).toHaveCount(0, { timeout: 15_000 });

    list = await platforms(page);
    expect(list.some((p) => p.code === code), "Nền tảng phải bị xóa khỏi DB").toBe(false);

    expect(pageErrors).toEqual([]);
  });

  test("TC-PLAT-02: Dropdown lọc nền tảng và select trong form nạp động từ danh mục", async ({ page }) => {
    page.setDefaultTimeout(20_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await login(page);
    await page.goto("/catalog");
    await page.waitForLoadState("networkidle");

    const code = "QADY" + Date.now().toString().slice(-5);
    const name = "QA Động " + code.slice(-3);
    const created = await page.request.post("/api/admin/catalog-platforms", { data: { code, name } });
    expect(created.status()).toBe(201);

    await page.reload();
    await page.waitForLoadState("networkidle");

    const filter = page.getByLabel("Lọc theo nền tảng");
    const filterOptions = await filter.locator("option").evaluateAll((opts) => opts.map((o) => ({ v: (o as HTMLOptionElement).value, t: o.textContent })));
    console.log("[Filter options]:", filterOptions);
    expect(filterOptions.some((o) => o.v === code && (o.t || "").includes(name)), "Dropdown lọc phải có nền tảng mới (đang hiện)").toBe(true);

    await page.getByRole("button", { name: /Thêm quà tặng|Thêm sản phẩm/i }).first().click();
    const drawer = page.locator("[role='dialog'][aria-labelledby='catalog-drawer-title']");
    await expect(drawer).toBeVisible();
    const platformSelect = drawer.locator("select").filter({ has: page.locator(`option[value="${code}"]`) }).first();
    const selectOptions = await drawer.locator("select option").evaluateAll((opts) => opts.map((o) => ({ v: (o as HTMLOptionElement).value, t: o.textContent })));
    console.log("[Drawer platform options]:", selectOptions);
    expect(selectOptions.some((o) => o.v === code), "Select nền tảng trong form phải nạp động").toBe(true);
    await expect(platformSelect).toBeVisible();

    await page.waitForTimeout(700);
    await page.screenshot({ path: `${artifactsDir}/catalog-platform-dynamic-dropdowns.png`, fullPage: false });

    // Cleanup: đóng drawer rồi xóa nền tảng test
    await drawer.getByRole("button", { name: /Hủy bỏ/i }).click();
    const del = await page.request.delete(`/api/admin/catalog-platforms/${code}`);
    console.log("[Cleanup platform]:", del.status());
  });

  test("TC-PLAT-03: GiftDrawer bỏ 'Liên kết gốc', có 'Nhà cung cấp / Shop', thẻ quà hiển thị provider", async ({ page }) => {
    page.setDefaultTimeout(25_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await login(page);
    await page.goto("/catalog");
    await page.waitForLoadState("networkidle");

    await page.getByRole("button", { name: /Thêm quà tặng|Thêm sản phẩm/i }).first().click();
    const drawer = page.locator("[role='dialog'][aria-labelledby='catalog-drawer-title']");
    await expect(drawer).toBeVisible();

    // Trường "Liên kết gốc sản phẩm" đã bị bỏ
    expect(await drawer.getByText(/Liên kết gốc/i).count(), "Không được còn trường 'Liên kết gốc sản phẩm'").toBe(0);
    // Trường provider mới có mặt
    const providerField = drawer.getByLabel(/Nhà cung cấp \/ Shop/i);
    await expect(providerField).toBeVisible();

    const title = "Quà QA provider " + Date.now().toString().slice(-5);
    await drawer.getByLabel(/Tên sản phẩm/i).fill(title);
    await drawer.getByLabel(/Liên kết tiếp thị/i).fill("https://shopee.vn/qa-provider-" + Date.now());
    await providerField.fill("QA Shop Linh Lan");

    // Upload ảnh từ thiết bị (PNG)
    const fileInput = drawer.locator('input[type="file"]');
    await expect(fileInput).toHaveCount(1);
    expect(await fileInput.getAttribute("accept")).toBe("image/png,image/jpeg,image/webp,image/gif");
    await fileInput.setInputFiles(pngFixture);
    const preview = drawer.locator("div.catalog-image-preview img");
    await expect(preview).toBeVisible({ timeout: 20_000 });
    const imgInfo = await preview.evaluate((el: HTMLImageElement) => ({ src: el.getAttribute("src"), w: el.naturalWidth, h: el.naturalHeight, complete: el.complete }));
    console.log("[Preview]", imgInfo);
    expect(imgInfo.src).toMatch(/^\/api\/uploads\/(catalog\/)?[0-9a-f-]{36}\.png$/);
    expect(imgInfo.complete).toBe(true);
    expect(imgInfo.w).toBeGreaterThan(0);

    await page.waitForTimeout(700);
    await page.screenshot({ path: `${artifactsDir}/catalog-drawer-provider-upload.png`, fullPage: false });

    const saveRes = page.waitForResponse((r) => r.url().includes("/api/admin/catalog-gifts") && r.request().method() === "POST");
    await drawer.getByRole("button", { name: /Lưu sản phẩm/i }).click();
    expect((await saveRes).status()).toBe(201);
    await expect(drawer).toBeHidden({ timeout: 20_000 });

    // Thẻ quà hiển thị provider + ảnh
    const row = page.locator("li.catalog-row", { hasText: title }).first();
    await expect(row).toBeVisible({ timeout: 20_000 });
    await expect(row.getByText("QA Shop Linh Lan", { exact: true })).toBeVisible();
    const thumb = row.locator("span.catalog-thumb img");
    await expect(thumb).toBeVisible();
    console.log("[Row thumb src]:", await thumb.getAttribute("src"));

    const items = await catalog(page);
    const saved = items.find((i) => i.title === title)!;
    console.log("[API saved]", { provider: saved.provider, imageUrl: saved.imageUrl, platform: saved.platform });
    expect(saved.provider).toBe("QA Shop Linh Lan");
    expect(saved.imageUrl).toMatch(/^\/api\/uploads\/(catalog\/)?[0-9a-f-]{36}\.png$/);

    await page.waitForTimeout(400);
    await page.screenshot({ path: `${artifactsDir}/catalog-row-with-provider.png`, fullPage: false });

    console.log("[Cleanup gift]:", await deleteGiftApi(page, saved.catalogItemId));
  });

  test("TC-PLAT-04: Upload ảnh catalog — nhận PNG/GIF, chặn SVG & file khác, serve lại đúng", async ({ page }) => {
    page.setDefaultTimeout(20_000);
    await login(page);

    const png = readFileSync(pngFixture);
    const okPng = await page.request.post("/api/uploads", { multipart: { scope: "catalog", file: { name: "ok.png", mimeType: "image/png", buffer: png } } });
    const okPngBody = await okPng.json().catch(() => ({}));
    console.log("[PNG catalog]", okPng.status(), okPngBody);
    expect(okPng.status()).toBe(201);
    expect(okPngBody.url).toMatch(/^\/api\/uploads\/catalog\/[0-9a-f-]{36}\.png$/);

    // Ảnh serve lại được (đúng content-type + nosniff)
    const served = await page.request.get(okPngBody.url);
    console.log("[Serve catalog image]", served.status(), served.headers()["content-type"], served.headers()["x-content-type-options"]);
    expect(served.status()).toBe(200);
    expect(served.headers()["content-type"]).toBe("image/png");
    expect(served.headers()["x-content-type-options"]).toBe("nosniff");

    // SVG bị chặn (magic bytes + không nằm trong whitelist)
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    const svgRes = await page.request.post("/api/uploads", { multipart: { scope: "catalog", file: { name: "evil.svg", mimeType: "image/svg+xml", buffer: svg } } });
    const svgBody = await svgRes.json().catch(() => ({}));
    console.log("[SVG]", svgRes.status(), svgBody);
    expect(svgRes.status()).toBe(400);
    expect(String(svgBody.message || "")).toMatch(/PNG, JPG, WEBP hoặc GIF/);

    // File text đổi đuôi .jpg
    const txt = await page.request.post("/api/uploads", { multipart: { scope: "catalog", file: { name: "fake.jpg", mimeType: "image/jpeg", buffer: Buffer.from("not an image") } } });
    console.log("[Fake JPG]", txt.status());
    expect(txt.status()).toBe(400);

    // GIF hợp lệ
    const gif = Buffer.concat([Buffer.from("GIF89a"), Buffer.alloc(64)]);
    const gifRes = await page.request.post("/api/uploads", { multipart: { scope: "catalog", file: { name: "ok.gif", mimeType: "image/gif", buffer: gif } } });
    const gifBody = await gifRes.json().catch(() => ({}));
    console.log("[GIF]", gifRes.status(), gifBody);
    expect(gifRes.status()).toBe(201);
    expect(gifBody.url).toMatch(/\.gif$/);

    // User thường không được upload ảnh catalog
    const userCtx = await page.context().browser()!.newContext({ baseURL: process.env.BASE_URL || "http://localhost:3000" });
    const userPage = await userCtx.newPage();
    await userPage.goto("/login");
    await userPage.locator('input[type="email"], input[name="email"]').first().fill("feedback-user@example.test");
    await userPage.locator('input[type="password"]').first().fill("feedback-pass-12345");
    await userPage.getByRole("button", { name: /(đăng nhập|dang nhap|login|sign in)/i }).first().click();
    await userPage.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30_000 });
    const forbidden = await userPage.request.post("/api/uploads", { multipart: { scope: "catalog", file: { name: "ok.png", mimeType: "image/png", buffer: png } } });
    console.log("[USER uploads catalog scope]", forbidden.status());
    expect(forbidden.status()).toBe(403);
    await userCtx.close();
  });

  test("TC-PLAT-06: Thông điệp lỗi upload tiếng Việt không bị mojibake", async ({ page }) => {
    await login(page);
    const png = readFileSync(pngFixture);

    const ctx = await page.context().browser()!.newContext({ baseURL: process.env.BASE_URL || "http://localhost:3000" });
    const userPage = await ctx.newPage();
    await userPage.goto("/login");
    await userPage.locator('input[type="email"], input[name="email"]').first().fill("feedback-user@example.test");
    await userPage.locator('input[type="password"]').first().fill("feedback-pass-12345");
    await userPage.getByRole("button", { name: /(đăng nhập|dang nhap|login|sign in)/i }).first().click();
    await userPage.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30_000 });

    const res = await userPage.request.post("/api/uploads", { multipart: { scope: "catalog", file: { name: "ok.png", mimeType: "image/png", buffer: png } } });
    const body = await res.json().catch(() => ({}));
    console.log("[403 message]", res.status(), body.message);
    await ctx.close();

    expect(res.status()).toBe(403);
    const msg = String(body.message || "");
    expect(msg, `Thông điệp bị mojibake: ${msg}`).not.toMatch(/Ã|Ä‘|áº|á»|Â|�/);
    expect(msg).toMatch(/Không có quyền tải ảnh này/i);
  });

  test("TC-PLAT-05: Desktop + Mobile — modal nền tảng, form provider, upload ảnh hiển thị gọn gàng", async ({ page }) => {
    page.setDefaultTimeout(25_000);
    await login(page);

    for (const vp of [{ width: 1440, height: 900, tag: "desktop" }, { width: 390, height: 844, tag: "mobile" }]) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/catalog");
      await page.waitForLoadState("networkidle");

      await page.getByRole("button", { name: /Quản lý nền tảng/i }).click();
      const modal = page.locator("[role='dialog'][aria-labelledby='platform-manager-title']");
      await expect(modal).toBeVisible();
      const mBox = await modal.boundingBox();
      console.log(`[${vp.tag}] platform modal box:`, mBox);
      expect(mBox!.x).toBeGreaterThanOrEqual(-1);
      expect(mBox!.x + mBox!.width).toBeLessThanOrEqual(vp.width + 1);
      await page.waitForTimeout(700);
      await page.screenshot({ path: `${artifactsDir}/catalog-platform-manager-${vp.tag}.png`, fullPage: false });
      await modal.getByRole("button", { name: /^Đóng$/ }).first().click();

      await page.getByRole("button", { name: /Thêm quà tặng|Thêm sản phẩm/i }).first().click();
      const drawer = page.locator("[role='dialog'][aria-labelledby='catalog-drawer-title']");
      await expect(drawer).toBeVisible();
      const dBox = await drawer.boundingBox();
      console.log(`[${vp.tag}] gift drawer box:`, dBox);
      expect(dBox!.x + dBox!.width).toBeLessThanOrEqual(vp.width + 1);
      await expect(drawer.getByLabel(/Nhà cung cấp \/ Shop/i)).toBeVisible();
      expect(await drawer.getByText(/Liên kết gốc/i).count()).toBe(0);

      await drawer.locator('input[type="file"]').setInputFiles(pngFixture);
      await expect(drawer.locator("div.catalog-image-preview img")).toBeVisible({ timeout: 20_000 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      console.log(`[${vp.tag}] horizontal overflow:`, overflow);
      expect(overflow).toBeLessThanOrEqual(1);

      await page.waitForTimeout(700);
      await page.screenshot({ path: `${artifactsDir}/catalog-drawer-provider-upload-${vp.tag}.png`, fullPage: false });
      await drawer.getByRole("button", { name: /Hủy bỏ/i }).click();
    }
  });
});
