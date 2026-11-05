import { expect, test, type Page } from "@playwright/test";
import sql from "mssql";
import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { databaseConfig } from "../../src/server/db/pools.ts";

if (existsSync(".env.local")) loadEnvFile(".env.local");

const adminEmail = "catalog-admin@example.test";
const adminPassword = "catalog-pass-12345";
const artifactsDir = "tests/qa/artifacts";

type Row = {
  catalogItemId: string; title: string; platform: string; provider?: string | null;
  imageUrl?: string | null; isActive: boolean; tags: Array<{ type: string; text: string }>; groups: string[];
};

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

async function rows(page: Page): Promise<Row[]> {
  const res = await page.request.get("/api/admin/catalog-gifts");
  expect(res.status()).toBe(200);
  return (await res.json()).items as Row[];
}

test.describe("Catalog UI Refactor (Taste Skill) — layout, toolbar, stats, card grid", () => {
  test.setTimeout(240_000);

  test.beforeEach(async () => { await clearRateLimit(); });

  test("TC-UI-CAT-01: Container max-w-7xl (1280px), căn giữa, không còn 896px", async ({ page }) => {
    page.setDefaultTimeout(20_000);
    await login(page);

    // Ở viewport rộng (1920) container phải đạt đúng trần 1280px của max-w-7xl
    await page.setViewportSize({ width: 1920, height: 950 });
    await page.goto("/catalog");
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(400);

    const wide = await page.evaluate(() => {
      const el = document.querySelector("main.catalog-page") as HTMLElement;
      const shell = document.querySelector("main") as HTMLElement;
      const cs = getComputedStyle(el);
      const b = el.getBoundingClientRect();
      return {
        pageWidth: Math.round(b.width), pageX: Math.round(b.x),
        maxWidth: cs.maxWidth, paddingLeft: cs.paddingLeft, paddingRight: cs.paddingRight,
        shellWidth: Math.round(shell.getBoundingClientRect().width), shellMaxWidth: getComputedStyle(shell).maxWidth,
      };
    });
    console.log("[Container 1920]", wide);
    expect(wide.maxWidth).toBe("1280px");
    expect(wide.shellWidth, "Khung nội dung phải đạt max-w-7xl = 1280px").toBeGreaterThanOrEqual(1279);
    expect(wide.shellWidth).toBeLessThanOrEqual(1281);
    expect(wide.pageWidth, "Nội dung không được co về 896px").toBeGreaterThan(1100);
    expect(wide.paddingLeft).toBe(wide.paddingRight);

    // Ở 1440 dùng hết bề rộng khả dụng, căn giữa
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/catalog");
    await page.waitForLoadState("networkidle");
    const narrow = await page.evaluate(() => {
      const pageEl = document.querySelector("main.catalog-page") as HTMLElement;
      const shell = document.querySelector("main") as HTMLElement;
      const b = pageEl.getBoundingClientRect();
      const sb = shell.getBoundingClientRect();
      return {
        width: Math.round(b.width), x: Math.round(b.x),
        leftGutter: Math.round(b.x - sb.x), rightGutter: Math.round(sb.right - (b.x + b.width)),
      };
    });
    console.log("[Container 1440]", narrow);
    expect(narrow.width).toBeGreaterThan(1080);
    // Căn giữa trong khung nội dung (bỏ qua sidebar 252px bên trái)
    expect(Math.abs(narrow.leftGutter - narrow.rightGutter)).toBeLessThanOrEqual(8);

    await page.screenshot({ path: `${artifactsDir}/catalog-ui-container-desktop.png`, fullPage: false });
  });

  test("TC-UI-CAT-02: Header actions + Toolbar đồng bộ (42px, 1 hàng, filter không cắt chữ)", async ({ page }) => {
    page.setDefaultTimeout(20_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await login(page);
    await page.goto("/catalog");
    await page.waitForLoadState("networkidle");

    // 2 nút chính đã chuyển lên Header, bên phải tiêu đề
    const header = page.locator("header.catalog-header");
    const manageBtn = header.getByRole("button", { name: /Quản lý nền tảng/i });
    const addBtn = header.getByRole("button", { name: /Thêm quà tặng/i });
    await expect(manageBtn).toBeVisible();
    await expect(addBtn).toBeVisible();
    const h1Box = await header.locator("h1").boundingBox();
    const mBox = await manageBtn.boundingBox();
    const aBox = await addBtn.boundingBox();
    console.log("[Header buttons]", { h1Box, mBox, aBox });
    for (const [name, b] of Object.entries({ manageBtn: mBox, addBtn: aBox })) {
      expect(b!.height, `${name} phải cao 42px`).toBeGreaterThanOrEqual(41.5);
      expect(b!.height, `${name} không vượt 42px`).toBeLessThanOrEqual(42.5);
      expect(b!.x, `${name} phải nằm bên phải tiêu đề`).toBeGreaterThan(h1Box!.x + h1Box!.width - 1);
    }
    // 2 nút cùng hàng với tiêu đề (tâm Y gần tâm khối h1)
    expect(Math.abs((mBox!.y + mBox!.height / 2) - (aBox!.y + aBox!.height / 2))).toBeLessThanOrEqual(2);

    // Toolbar: search co giãn + 2 select + toggle, cùng 1 hàng
    const search = page.locator("label.catalog-toolbar-search").first();
    const platform = page.getByLabel("Lọc theo nền tảng");
    const visibility = page.getByLabel("Lọc theo trạng thái hiển thị");
    const toolbar = page.locator("div.catalog-toolbar-unified");
    const boxes: Record<string, { x: number; y: number; width: number; height: number }> = {
      search: (await search.boundingBox())!,
      platform: (await platform.boundingBox())!,
      visibility: (await visibility.boundingBox())!,
      toggle: (await toolbar.locator("div.catalog-view-toggle").boundingBox())!,
    };
    for (const [k, b] of Object.entries(boxes)) console.log(`[Toolbar ${k}]`, b);
    // Không rớt dòng
    const centers = Object.values(boxes).map((b) => b.y + b.height / 2);
    expect(Math.max(...centers) - Math.min(...centers)).toBeLessThanOrEqual(6);
    // Search co giãn thoáng (>=240px) và select đủ rộng, không cắt chữ
    expect(boxes.search.width).toBeGreaterThanOrEqual(240);
    for (const [name, b] of Object.entries({ platform: boxes.platform, visibility: boxes.visibility })) {
      expect(b.width, `${name} phải >= 190px`).toBeGreaterThanOrEqual(189);
      expect(b.height, `${name} phải cao 42px`).toBeGreaterThanOrEqual(41.5);
    }
    const truncated = await page.locator("select.catalog-toolbar-filter").evaluateAll((els) =>
      els.map((el) => ({ sw: (el as HTMLSelectElement).scrollWidth, cw: (el as HTMLSelectElement).clientWidth, text: (el as HTMLSelectElement).selectedOptions[0]?.textContent }))
    );
    console.log("[Filter select metrics]", truncated);
    for (const t of truncated) expect(t.sw, `Nhãn bị cắt: ${t.text}`).toBeLessThanOrEqual(t.cw + 1);

    await page.screenshot({ path: `${artifactsDir}/catalog-ui-toolbar-desktop.png`, fullPage: false });
  });

  test("TC-UI-CAT-08: Trang dịch lên sát tab sidebar, không còn khoảng trống trên", async ({ page }) => {
    page.setDefaultTimeout(20_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await login(page);
    await page.goto("/catalog");
    await page.waitForLoadState("networkidle");

    const eyebrow = await page.locator("p.catalog-eyebrow").boundingBox();
    const h1 = await page.locator("header.catalog-header h1").boundingBox();
    const pageBox = await page.locator("main.catalog-page").boundingBox();
    const sidebarActive = await page.locator("aside a[href='/catalog']").first().boundingBox();
    console.log("[Spacing]", { eyebrow, h1, pageBox, sidebarActive });

    // Nội dung bắt đầu gần đỉnh: header app 64px + pt-3 + padding trang nhỏ
    expect(pageBox!.y, "Khoảng trống trên cùng quá lớn").toBeLessThanOrEqual(110);
    expect(eyebrow!.y, "Eyebrow phải sát đỉnh nội dung").toBeLessThanOrEqual(140);
    // Nội dung không bị đẩy xuống bởi padding lớn: đỉnh tới h1 < 170px
    expect(h1!.y).toBeLessThanOrEqual(170);
  });

  test("TC-UI-CAT-03: Quick Stats — 4 thẻ số liệu đúng nhãn & số", async ({ page }) => {
    page.setDefaultTimeout(20_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await login(page);
    await page.goto("/catalog");
    await page.waitForLoadState("networkidle");

    const stats = page.locator("div.catalog-stats-grid[aria-label='Thống kê nhanh'] > span.catalog-stat-card");
    await expect(stats).toHaveCount(4);
    const texts = await stats.allInnerTexts();
    console.log("[Stats]", texts);
    for (const label of ["Tổng sản phẩm", "Đang hiển thị", "Đang ẩn", "Lượt click"]) {
      expect(texts.join(" | "), `Thiếu nhãn ${label}`).toContain(label);
    }

    const api = await rows(page);
    const numbers = texts.map((t) => t.replace(/\s+/g, " ").trim());
    const total = api.length;
    const active = api.filter((r) => r.isActive).length;
    console.log("[Stats vs API]", { total, active, hidden: total - active });
    expect(numbers[0]).toContain(String(total));
    expect(numbers[1]).toContain(String(active));
    expect(numbers[2]).toContain(String(total - active));

    // Định dạng "Lượt click": phải là số đã format, không phải chuỗi nối kiểu 0000000004
    const clicksText = numbers[3].replace("Lượt click", "").trim();
    console.log("[Clicks text]", JSON.stringify(clicksText));
    expect(clicksText, `Giá trị Lượt click sai định dạng: "${clicksText}"`).not.toMatch(/^0\d/);

    const box = await stats.first().boundingBox();
    expect(box!.height).toBeGreaterThan(60);
  });

  test("TC-UI-CAT-04: Rich card — thumbnail 96x96, badge sàn, provider, chip nhóm, tag, không cắt chữ", async ({ page }) => {
    page.setDefaultTimeout(20_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await login(page);
    await page.goto("/catalog");
    await page.waitForLoadState("networkidle");

    const api = await rows(page);
    const withTags = api.find((r) => r.tags.length > 0);
    console.log("[Item with tags]", withTags && { title: withTags.title, tags: withTags.tags });

    const cards = page.locator("ul.catalog-cards-grid > li.catalog-card-item");
    const count = await cards.count();
    console.log("[Card count on page]:", count);
    expect(count).toBeGreaterThan(0);

    const first = cards.first();
    const thumb = await first.locator("span.catalog-card-thumb-large").boundingBox();
    console.log("[Thumb box]", thumb);
    expect(Math.round(thumb!.width)).toBe(96);
    expect(Math.round(thumb!.height)).toBe(96);

    // Ảnh preview hoặc fallback icon
    const imgCount = await first.locator("span.catalog-card-thumb-large img").count();
    const fallbackCount = await first.locator("span.catalog-card-thumb-large svg").count();
    console.log("[Thumb img/fallback]", { imgCount, fallbackCount });
    expect(imgCount + fallbackCount).toBeGreaterThan(0);

    // Badge sàn
    const platformBadge = first.locator("span.catalog-platform");
    await expect(platformBadge).toBeVisible();
    const badgeText = (await platformBadge.innerText()).trim();
    console.log("[Platform badge]", badgeText);
    expect(badgeText.length).toBeGreaterThan(0);

    const cardBox = await first.boundingBox();
    const titleBox = await first.locator("strong.catalog-row-title").boundingBox();
    console.log("[Card box]", cardBox, "| [Title box]", titleBox);
    expect(cardBox!.height, "Thẻ quà không được cao bất thường (>320px)").toBeLessThanOrEqual(320);
    expect(titleBox!.width, "Tiêu đề bị bóp hẹp (chữ dồn cột dọc)").toBeGreaterThanOrEqual(120);

    // Không cắt chữ tiêu đề
    const titleEl = first.locator("strong.catalog-row-title");
    const clip = await titleEl.evaluate((el) => ({ sw: el.scrollWidth, cw: el.clientWidth, overflowWrap: getComputedStyle(el).overflowWrap }));
    console.log("[Title clip check]", clip);
    expect(clip.sw - clip.cw).toBeLessThanOrEqual(1);

    // Tag sở thích / kiêng kỵ phải hiển thị trên card
    if (withTags) {
      const tagCard = page.locator("li.catalog-card-item", { hasText: withTags.title }).first();
      const tagTexts = await tagCard.locator("span.catalog-tag").allInnerTexts().catch(() => [] as string[]);
      console.log("[Tags rendered on card]", tagTexts, "| API tags:", withTags.tags.map((t) => t.text));
      expect(tagTexts.length, `Thẻ quà phải render chip tag sở thích/kiêng kỵ (đang có ${withTags.tags.length} tag trong DB)`).toBeGreaterThanOrEqual(withTags.tags.length);
      for (const tag of withTags.tags) {
        expect(tagTexts.join(" | "), `Thiếu chip tag "${tag.text}"`).toContain(tag.text);
      }
    }

    await page.screenshot({ path: `${artifactsDir}/catalog-ui-cards-grid-desktop.png`, fullPage: false });
  });

  test("TC-UI-CAT-05: Cụm thao tác — switch + Sửa + Xóa, mỗi nút >=32px, không dính nhau", async ({ page }) => {
    page.setDefaultTimeout(20_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await login(page);
    await page.goto("/catalog");
    await page.waitForLoadState("networkidle");

    const api = await rows(page);
    const card = page.locator("li.catalog-card-item", { hasText: api[0].title }).first();
    await expect(card).toBeVisible();

    const switchBox = await card.locator("button[role='switch']").boundingBox();
    const editBox = await card.getByRole("button", { name: `Sửa ${api[0].title}` }).boundingBox();
    const delBox = await card.getByRole("button", { name: `Xóa ${api[0].title}` }).boundingBox();
    console.log("[Action boxes]", { switchBox, editBox, delBox });

    for (const [name, b] of Object.entries({ switchBox, editBox, delBox })) {
      expect(b!.width, `${name} phải >= 32px`).toBeGreaterThanOrEqual(32);
      expect(b!.height, `${name} phải >= 32px`).toBeGreaterThanOrEqual(32);
    }

    const gapEditDel = Math.abs((delBox!.x) - (editBox!.x + editBox!.width));
    const gapSwitchEdit = Math.abs((editBox!.x) - (switchBox!.x + switchBox!.width));
    console.log("[Gaps]", { gapSwitchEdit, gapEditDel });
    expect(gapEditDel).toBeGreaterThanOrEqual(4);
    expect(gapSwitchEdit).toBeGreaterThanOrEqual(4);
    // Không chồng lấn theo trục x
    const overlaps = (a: typeof editBox, b: typeof delBox) => !(a!.x + a!.width <= b!.x + 0.5 || b!.x + b!.width <= a!.x + 0.5);
    expect(overlaps(editBox, delBox)).toBe(false);
    expect(overlaps(switchBox, editBox)).toBe(false);
  });

  test("TC-UI-CAT-06: Toggle Grid / List hoạt động", async ({ page }) => {
    page.setDefaultTimeout(20_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await login(page);
    await page.goto("/catalog");
    await page.waitForLoadState("networkidle");

    const gridBtn = page.getByRole("button", { name: /^Lưới$/ });
    const listBtn = page.getByRole("button", { name: /^Danh sách$/ });
    const grid = page.locator("ul.catalog-cards-grid");

    // Mặc định: Grid nhiều cột
    await expect(gridBtn).toHaveAttribute("aria-pressed", "true");
    const cols = await grid.evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(" ").length);
    console.log("[Grid columns desktop]:", cols);
    expect(cols).toBeGreaterThanOrEqual(2);

    await listBtn.click();
    await expect(listBtn).toHaveAttribute("aria-pressed", "true");
    await expect(grid).toHaveClass(/is-list/);
    const listCols = await grid.evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(" ").length);
    console.log("[List columns]:", listCols);
    expect(listCols).toBe(1);

    await page.screenshot({ path: `${artifactsDir}/catalog-ui-list-desktop.png`, fullPage: false });

    await gridBtn.click();
    await expect(gridBtn).toHaveAttribute("aria-pressed", "true");
    await expect(grid).not.toHaveClass(/is-list/);
  });

  test("TC-UI-CAT-07: Mobile 390x844 — không tràn ngang, stats 2 cột, toolbar xếp gọn", async ({ page }) => {
    page.setDefaultTimeout(20_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await login(page);
    await page.goto("/catalog");
    await page.waitForLoadState("networkidle");

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    console.log("[Mobile overflow]:", overflow);
    expect(overflow).toBeLessThanOrEqual(1);

    const statsCols = await page.locator("div.catalog-stats-grid").evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(" ").length);
    console.log("[Mobile stats columns]:", statsCols);
    expect(statsCols).toBe(2);

    const cardWidths = await page.locator("ul.catalog-cards-grid > li").evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().width)));
    console.log("[Mobile card widths]:", cardWidths.slice(0, 3));
    expect(Math.max(...cardWidths.slice(0, 3))).toBeGreaterThan(300);

    const selectWidths = await page.locator("select.catalog-toolbar-filter").evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().width)));
    console.log("[Mobile filter select widths]", selectWidths);
    for (const w of selectWidths) expect(w, "Select lọc trên mobile quá hẹp, không đọc được giá trị").toBeGreaterThanOrEqual(100);

    const editBtn = page.getByRole("button", { name: /^Sửa / }).first();
    const eb = await editBtn.boundingBox();
    console.log("[Mobile edit button]", eb);
    expect(eb!.width).toBeGreaterThanOrEqual(32);
    expect(eb!.height).toBeGreaterThanOrEqual(32);

    await page.screenshot({ path: `${artifactsDir}/catalog-ui-mobile.png`, fullPage: false });
  });
});
