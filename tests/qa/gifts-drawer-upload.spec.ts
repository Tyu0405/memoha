import { expect, test, type Page } from "@playwright/test";
import sql from "mssql";
import { readFileSync, existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { databaseConfig } from "../../src/server/db/pools.ts";

if (existsSync(".env.local")) loadEnvFile(".env.local");

const userEmail = process.env.QA_USER_EMAIL || "feedback-user@example.test";
const userPassword = process.env.QA_USER_PASSWORD || "feedback-pass-12345";
const artifactsDir = "tests/qa/artifacts";
const fixture = "tests/qa/fixtures/qa-upload-gift.png";

async function clearRateLimit() {
  const dbUrl = process.env.AUTH_DATABASE_URL || "";
  const pool = await new sql.ConnectionPool(databaseConfig(dbUrl)).connect();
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

async function openGiftDrawer(page: Page) {
  await page.goto("/gifts");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: /Thêm ý tưởng mới/i }).first().click();
  const form = page.locator("form#gift-drawer-form");
  await expect(form).toBeVisible({ timeout: 15_000 });
  return form;
}

test.describe("Gifts Drawer — Upload ảnh & hồi quy thẻ quà", () => {
  test.setTimeout(120_000);

  test.beforeEach(async () => {
    await clearRateLimit();
  });

  test("TC-GIFT-01: Drawer 'Thêm ý tưởng mới' không còn thẻ gợi ý / sponsor sản phẩm", async ({ page }) => {
    page.setDefaultTimeout(10_000);
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(`${e.name}: ${e.message}`));

    await page.setViewportSize({ width: 1280, height: 850 });
    await loginAsUser(page);
    const form = await openGiftDrawer(page);
    const drawer = page.locator("div.max-w-md").first();

    // No sponsored product suggestion cards inside the drawer
    for (const banned of [/Sponsor/i, /Xu hướng/i, /Xem nơi bán/i, /Lưu vào ý tưởng/i, /Gợi ý mua/i]) {
      const count = await drawer.getByText(banned).count();
      console.log(`[Drawer banned text] ${banned}: ${count}`);
      expect(count, `Drawer còn thẻ gợi ý/sponsor: ${banned}`).toBe(0);
    }
    expect(await drawer.locator('a[href*="shopee"], a[href*="tiki"]').count()).toBe(0);

    // Core fields still present
    await expect(form.getByPlaceholder(/Một bó cúc trắng/i)).toBeVisible();
    await expect(form.locator("select").first()).toBeVisible();
    await expect(page.locator('button[form="gift-drawer-form"]')).toBeVisible();

    expect(pageErrors).toEqual([]);
    // Chờ animation mở drawer kết thúc để ảnh bằng chứng không bị chụp giữa lúc fade-in
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${artifactsDir}/gift-drawer-no-suggestions-desktop.png`, fullPage: false });
  });

  test("TC-GIFT-02: Upload ảnh từ máy -> preview -> lưu quà -> thẻ quà hiển thị ảnh vừa upload", async ({ page }) => {
    page.setDefaultTimeout(15_000);
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(`${e.name}: ${e.message}`));

    const uploadResponses: Array<{ status: number; url?: string }> = [];
    page.on("response", async (res) => {
      if (res.url().includes("/api/uploads") && res.request().method() === "POST") {
        let body: any = null;
        try { body = await res.json(); } catch { /* ignore */ }
        uploadResponses.push({ status: res.status(), url: body?.url });
      }
    });

    await page.setViewportSize({ width: 1280, height: 850 });
    await loginAsUser(page);
    const form = await openGiftDrawer(page);

    const giftName = "Quà QA upload " + Date.now().toString().slice(-5);
    await form.getByPlaceholder(/Một bó cúc trắng/i).fill(giftName);

    // Open the image area, then upload from disk
    await form.getByText(/Chọn hình ảnh/i).first().click();
    const fileInput = form.locator('input[type="file"]');
    await expect(fileInput).toHaveCount(1);
    await fileInput.setInputFiles(fixture);

    // Upload accepted by the API
    await expect.poll(() => uploadResponses.length, { timeout: 15_000 }).toBeGreaterThan(0);
    const upload = uploadResponses[0];
    console.log("[POST /api/uploads]:", upload);
    expect(upload.status).toBe(201);
    expect(upload.url).toMatch(/^\/api\/uploads\/[0-9a-f-]{36}\.png$/);

    // Preview renders the uploaded asset
    const preview = form.locator(`img[src="${upload.url}"]`).first();
    await expect(preview).toBeVisible({ timeout: 10_000 });
    const natural = await preview.evaluate((el: HTMLImageElement) => ({ w: el.naturalWidth, h: el.naturalHeight, complete: el.complete }));
    console.log("[Preview image]", natural);
    expect(natural.complete).toBe(true);
    expect(natural.w).toBeGreaterThan(0);

    // Image bytes are served back with the right content-type
    const served = await page.request.get(upload.url!);
    expect(served.status()).toBe(200);
    expect(served.headers()["content-type"]).toContain("image/png");

    await page.screenshot({ path: `${artifactsDir}/gift-drawer-upload-preview-desktop.png`, fullPage: false });

    // Save the gift (submit button lives in the sticky footer, linked via form=)
    await page.locator('button[form="gift-drawer-form"]').click();
    await expect(form).toBeHidden({ timeout: 20_000 });

    // Card appears in list with the uploaded image
    const listGrid = page.locator("div.grid").filter({ has: page.locator('button[title="Xóa ý tưởng quà"]') }).first();
    const card = listGrid.locator("> div", { hasText: giftName }).first();
    await expect(card).toBeVisible({ timeout: 20_000 });
    const cardImg = card.locator(`img[src="${upload.url}"]`).first();
    await expect(cardImg).toBeVisible({ timeout: 10_000 });

    // Persisted in API too
    const listRes = await page.request.get("/api/gift-items");
    expect(listRes.status()).toBe(200);
    const items = (await listRes.json()).items as Array<{ giftNameSnapshot?: string; imageUrl?: string }>;
    const saved = items.find((i) => i.giftNameSnapshot === giftName);
    console.log("[Saved gift item]:", saved);
    expect(saved?.imageUrl).toBe(upload.url);

    expect(pageErrors).toEqual([]);
    await page.screenshot({ path: `${artifactsDir}/gift-card-with-uploaded-image-desktop.png`, fullPage: false });
  });

  test("TC-GIFT-03: Hồi quy nút thẻ quà — quà hệ thống chỉ Xóa, quà tự tạo có Sửa + Xóa", async ({ page }) => {
    page.setDefaultTimeout(15_000);
    await page.setViewportSize({ width: 1280, height: 850 });
    await loginAsUser(page);
    await page.goto("/gifts");
    await page.waitForLoadState("networkidle");

    const listRes = await page.request.get("/api/gifts");
    expect(listRes.status()).toBe(200);
    const items = ((await listRes.json()).items || []) as Array<{
      itemId?: string; giftNameSnapshot?: string; isCustom?: boolean; archivedAt?: string | null;
    }>;
    const active = items.filter((i) => !i.archivedAt && i.giftNameSnapshot);
    const systemNames = [...new Set(active.filter((i) => i.isCustom === false).map((i) => i.giftNameSnapshot!))];
    const customNames = [...new Set(active.filter((i) => i.isCustom === true).map((i) => i.giftNameSnapshot!))];
    console.log("[System suggested names]:", systemNames);
    console.log("[Custom gift names]:", customNames.slice(0, 5), "...", customNames.length, "total");
    expect(systemNames.length, "Cần ít nhất 1 quà hệ thống để kiểm hồi quy").toBeGreaterThan(0);
    expect(customNames.length, "Cần ít nhất 1 quà tự tạo để kiểm hồi quy").toBeGreaterThan(0);

    const listGrid = page.locator("div.grid").filter({ has: page.locator('button[title="Xóa ý tưởng quà"]') }).first();
    const cards = listGrid.locator("> div");
    const searchBox = page.getByPlaceholder(/Tìm tên quà/i);

    // Lọc theo tên để đảm bảo thẻ cần kiểm luôn nằm trong trang hiện tại
    async function checkCardsFor(name: string, expected: "system" | "custom") {
      await searchBox.fill(name);
      await page.waitForTimeout(600);
      const visible = await cards.count();
      let checked = 0;
      for (let i = 0; i < visible; i++) {
        const card = cards.nth(i);
        if (!(await card.innerText()).includes(name)) continue;
        const editCount = await card.getByRole("button", { name: /Sửa ý tưởng quà/i }).count();
        const deleteCount = await card.locator('button[title="Xóa ý tưởng quà"]').count();
        if (expected === "system") {
          expect(editCount, `Quà hệ thống không được có nút Sửa (${name})`).toBe(0);
        } else {
          expect(editCount, `Quà tự tạo phải có nút Sửa (${name})`).toBe(1);
        }
        expect(deleteCount, `Thẻ quà phải có nút Xóa (${name})`).toBe(1);
        checked++;
      }
      return checked;
    }

    const systemChecked = await checkCardsFor(systemNames[0], "system");
    console.log("[Checked system cards]:", systemChecked);
    expect(systemChecked, "Phải kiểm được ít nhất 1 thẻ quà hệ thống").toBeGreaterThan(0);

    const customName = customNames[0];
    const customChecked = await checkCardsFor(customName, "custom");
    console.log("[Checked custom cards]:", customChecked, "|", customName);
    expect(customChecked, "Phải kiểm được ít nhất 1 thẻ quà tự tạo").toBeGreaterThan(0);

    await searchBox.fill("");
    await page.waitForTimeout(500);

    // API guard: sửa quà gợi ý hệ thống phải bị chặn 409
    const systemItem = active.find((i) => i.isCustom === false && i.itemId);
    if (systemItem?.["itemId"]) {
      const patch = await page.request.patch(`/api/gift-items/${systemItem.itemId}`, { data: { giftName: "QA thu doi ten" } });
      const patchStatus = patch.status();
      const body = await patch.json().catch(() => ({}));
      console.log("[PATCH system gift]", patchStatus, body);
      expect(patchStatus).toBe(409);
      expect(String(body.message || "")).toMatch(/gợi ý hệ thống/i);
    }

    await page.screenshot({ path: `${artifactsDir}/gift-cards-system-vs-custom.png`, fullPage: false });
  });

  test("TC-GIFT-04: Mobile 390x844 — drawer vừa viewport, upload khả dụng, preview + lưu thành công", async ({ page }) => {
    page.setDefaultTimeout(15_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await loginAsUser(page);
    const form = await openGiftDrawer(page);

    const drawer = page.locator("div.max-w-md").first();
    const box = await drawer.boundingBox();
    console.log("[Mobile drawer box]:", box);
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(391);

    const giftName = "Quà mobile " + Date.now().toString().slice(-5);
    await form.getByPlaceholder(/Một bó cúc trắng/i).fill(giftName);
    await form.getByText(/Chọn hình ảnh/i).first().click();

    const uploadBtn = form.getByRole("button", { name: /Tải ảnh từ máy/i });
    await expect(uploadBtn).toBeVisible();
    const btnBox = await uploadBtn.boundingBox();
    console.log("[Mobile upload button box]:", btnBox);
    expect(btnBox!.height).toBeGreaterThanOrEqual(32);

    await form.locator('input[type="file"]').setInputFiles(fixture);
    const preview = form.locator('img[src^="/api/uploads/"]').first();
    await expect(preview).toBeVisible({ timeout: 15_000 });
    const previewBox = await preview.boundingBox();
    console.log("[Mobile preview box]:", previewBox);
    expect(previewBox!.width).toBeGreaterThan(100);

    const saveBtn = page.locator('button[form="gift-drawer-form"]');
    await saveBtn.scrollIntoViewIfNeeded();
    await expect(saveBtn).toBeVisible();
    await page.screenshot({ path: `${artifactsDir}/gift-drawer-upload-preview-mobile.png`, fullPage: false });

    await saveBtn.click();
    await expect(form).toBeHidden({ timeout: 20_000 });
    await expect(page.getByText(giftName).first()).toBeVisible({ timeout: 20_000 });
    await page.screenshot({ path: `${artifactsDir}/gift-card-with-uploaded-image-mobile.png`, fullPage: false });
  });

  test("TC-GIFT-05: API /api/uploads — chặn sai định dạng, quá 5MB và chưa đăng nhập", async ({ page }) => {
    await loginAsUser(page);

    // 1. Chưa đăng nhập -> 401
    const pngHeader = readFileSync(fixture);
    const anon = await page.request.post("/api/uploads", {
      headers: { cookie: "" },
      multipart: { file: { name: "a.png", mimeType: "image/png", buffer: pngHeader } },
    });
    console.log("[Anonymous upload status]:", anon.status());
    expect(anon.status()).toBe(401);

    // 2. File text đổi đuôi .png -> 400 (kiểm tra magic bytes)
    const fakeRes = await page.request.post("/api/uploads", {
      multipart: { file: { name: "fake.png", mimeType: "image/png", buffer: Buffer.from("day khong phai anh") } },
    });
    const fakeBody = await fakeRes.json().catch(() => ({}));
    console.log("[Fake png status/body]:", fakeRes.status(), fakeBody);
    expect(fakeRes.status()).toBe(400);
    expect(String(fakeBody.message || "")).toMatch(/PNG, JPG, WEBP hoặc GIF/);

    // 3. Ảnh > 5MB -> 400/413
    const bigRes = await page.request.post("/api/uploads", {
      multipart: { file: { name: "big.png", mimeType: "image/png", buffer: Buffer.concat([pngHeader, Buffer.alloc(6 * 1024 * 1024)]) } },
    });
    console.log("[Oversize upload status]:", bigRes.status());
    expect([400, 413]).toContain(bigRes.status());
    if (bigRes.status() === 400) {
      const bigBody = await bigRes.json().catch(() => ({}));
      expect(String(bigBody.message || "")).toMatch(/5 MB/);
    }

    // 4. Ảnh hợp lệ -> 201 và đọc lại được
    const okRes = await page.request.post("/api/uploads", {
      multipart: { file: { name: "ok.png", mimeType: "image/png", buffer: pngHeader } },
    });
    const okBody = await okRes.json();
    console.log("[Valid upload status/body]:", okRes.status(), okBody);
    expect(okRes.status()).toBe(201);
    const served = await page.request.get(okBody.url);
    expect(served.status()).toBe(200);
    expect(served.headers()["content-type"]).toContain("image/png");
    expect(served.headers()["x-content-type-options"]).toBe("nosniff");
  });

  test("TC-GIFT-06: Thông điệp lỗi API tiếng Việt không bị mojibake (UTF-8 hỏng)", async ({ page }) => {
    await loginAsUser(page);

    const relRes = await page.request.get("/api/relatives");
    const relatives = (await relRes.json()).items || [];
    expect(relatives.length).toBeGreaterThan(0);
    const relativeId = relatives[0].relativeId;

    // POST /api/gifts validate URL (src/features/gifts/repository.ts)
    const badUrl = await page.request.post("/api/gifts", {
      data: { relativeId, giftName: "QA encoding probe", directProductUrl: "ftp://bad-url" },
    });
    const badUrlBody = await badUrl.json().catch(() => ({}));
    console.log("[POST /api/gifts bad URL]", badUrl.status(), badUrlBody.message);
    expect(badUrl.status()).toBe(400);
    const message = String(badUrlBody.message || "");
    // Mojibake markers: doubled UTF-8 (Ã¡Â, áº£, Ä‘, ...) hoặc ký tự thay thế
    expect(message, `Thông điệp lỗi bị mojibake: ${message}`).not.toMatch(/Ã|Ä‘|áº|á»|Â|�/);
    expect(message).toMatch(/Đường dẫn sản phẩm/);

    // Các nhánh lỗi khác của cùng endpoint (repository.ts) — phải là tiếng Việt UTF-8 đúng
    const probes: Array<{ label: string; data: Record<string, unknown>; expectedStatus: number }> = [
      { label: "URL > 2048 ký tự", data: { relativeId, giftName: "QA long url", directProductUrl: "https://shopee.vn/" + "a".repeat(2050) }, expectedStatus: 400 },
      { label: "Tên quà > 255 ký tự", data: { relativeId, giftName: "Q".repeat(300) }, expectedStatus: 400 },
      { label: "Người nhận không tồn tại", data: { relativeId: "11111111-1111-1111-1111-111111111111", giftName: "QA bad relative" }, expectedStatus: 404 },
    ];
    const bad: string[] = [];
    for (const probe of probes) {
      const res = await page.request.post("/api/gifts", { data: probe.data });
      const body = await res.json().catch(() => ({}));
      const text = String(body.message || "");
      console.log(`[Probe ${probe.label}]`, res.status(), text);
      expect(res.status(), probe.label).toBe(probe.expectedStatus);
      if (/Ã|Ä‘|áº|á»|Â|�/.test(text)) bad.push(`${probe.label}: ${text}`);
    }
    // Nhánh trạng thái / xóa quà (repository.ts dòng 68, 69)
    const ghostId = "11111111-2222-3333-4444-555555555555";
    const badStatus = await page.request.patch(`/api/gifts/${ghostId}`, { data: { status: "KHONG_HOP_LE" } });
    const badStatusBody = await badStatus.json().catch(() => ({}));
    console.log("[PATCH invalid status]", badStatus.status(), badStatusBody.message);
    expect([400, 404]).toContain(badStatus.status());
    if (/Ã|Ä‘|áº|á»|Â|�/.test(String(badStatusBody.message || ""))) bad.push(`Trạng thái không hợp lệ: ${badStatusBody.message}`);

    const delRes = await page.request.delete(`/api/gift-items/${ghostId}`);
    const delBody = await delRes.json().catch(() => ({}));
    console.log("[DELETE ghost gift]", delRes.status(), delBody.message);
    expect([400, 404]).toContain(delRes.status());
    if (/Ã|Ä‘|áº|á»|Â|�/.test(String(delBody.message || ""))) bad.push(`Xóa quà: ${delBody.message}`);

    expect(bad, `Còn ${bad.length} thông điệp mojibake: ${bad.join(" || ")}`).toEqual([]);
  });
});
