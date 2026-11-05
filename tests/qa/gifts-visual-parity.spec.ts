import { expect, test } from "@playwright/test";
import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools.ts";

const email = "feedback-user@example.test";
const password = "feedback-pass-12345";

test.describe("Visual Parity & Functional Verification - Tab Quà Tặng & Sự Kiện", () => {
  test.setTimeout(180_000);

  test("Comprehensive Parity Test - Desktop Library, Drawer, Board, Mobile & Events", async ({ page }) => {
    // Clear rate limit in Auth DB
    const auth = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
    try {
      await auth.request().query("DELETE dbo.rateLimit");
    } finally {
      await auth.close();
    }

    // ==========================================
    // 1. LOGIN
    // ==========================================
    await page.setViewportSize({ width: 1037, height: 900 });
    await page.goto("/login");
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByLabel("Mật khẩu", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await page.waitForURL(url => !url.pathname.startsWith("/login"), { timeout: 30_000 });

    // ==========================================
    // 2. DESKTOP LIBRARY VIEW (/gifts)
    // ==========================================
    await page.goto("/gifts");
    await expect(page.getByText(/NHỮNG ĐIỀU NHỎ, TÌNH THƯƠNG LỚN/i)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole("heading", { name: "Quà tặng" })).toBeVisible();

    // Tab switcher
    const libraryTab = page.getByRole("button", { name: /Danh sách ý tưởng/i });
    const boardTab = page.getByRole("button", { name: /Trạng thái quà/i });
    await expect(libraryTab).toBeVisible();
    await expect(boardTab).toBeVisible();

    // Urgent Callout Banner
    const urgentBanner = page.locator("section[aria-label='Nhắc nhở chuẩn bị quà khẩn cấp']");
    await expect(urgentBanner).toBeVisible();
    await expect(urgentBanner.getByText(/Còn 7 ngày nữa là Sinh nhật Ba/i)).toBeVisible();
    await expect(urgentBanner.getByText(/Hộp trà thảo mộc/i)).toBeVisible();

    // Section "Danh sách ý tưởng"
    await expect(page.getByRole("heading", { name: "Danh sách ý tưởng" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Thêm ý tưởng mới/i })).toBeVisible();
    await expect(page.getByPlaceholder("Tìm tên quà, người nhận, nguồn...")).toBeVisible();

    // Grid cards (should have 6 seeded cards)
    const cards = page.locator(".grid.grid-cols-1.md\\:grid-cols-2 > div");
    await expect(cards).toHaveCount(6);

    // Section "Khám phá thêm quà"
    const discoverySection = page.locator("section[aria-label='Khám phá thêm quà']");
    await expect(discoverySection).toBeVisible();
    await expect(discoverySection.getByRole("heading", { name: "Khám phá thêm quà" })).toBeVisible();

    // Take full page screenshot of Library
    await page.screenshot({ path: "tests/qa/artifacts/parity-local-gifts-library.png", fullPage: true });

    // ==========================================
    // 3. SLIDE-OVER SHEET / DRAWER "THÊM Ý TƯỞNG MỚI"
    // ==========================================
    await page.getByRole("button", { name: /Thêm ý tưởng mới/i }).click();
    const drawer = page.locator(".fixed.inset-y-0.right-0");
    await expect(drawer).toBeVisible({ timeout: 10_000 });
    await expect(drawer.getByRole("heading", { name: /Thêm ý tưởng mới/i })).toBeVisible();
    await expect(drawer.getByText("Một món quà, một chút quan tâm.")).toBeVisible();

    // Verify fields
    await expect(drawer.getByPlaceholder(/Ví dụ: Một bó cúc trắng/i)).toBeVisible();
    await expect(drawer.getByPlaceholder(/Cửa hàng, thương hiệu hoặc tự làm/i)).toBeVisible();
    await expect(drawer.getByPlaceholder(/Chưa đặt ngân sách/i)).toBeVisible();
    await expect(drawer.getByText("Chọn hình ảnh")).toBeVisible();

    // Take drawer screenshot
    await page.screenshot({ path: "tests/qa/artifacts/parity-local-drawer.png" });

    // Create a new gift via drawer
    await drawer.getByPlaceholder(/Ví dụ: Một bó cúc trắng/i).fill("Bình giữ nhiệt phong cách Bắc Âu");
    await drawer.locator("select").first().selectOption({ label: "Linh" });
    await drawer.getByPlaceholder(/Cửa hàng, thương hiệu hoặc tự làm/i).fill("Tiệm đồ decor");
    await drawer.getByPlaceholder(/Chưa đặt ngân sách/i).fill("320.000 ₫");

    await drawer.getByRole("button", { name: /Lưu ý tưởng/i }).click();
    await expect(page.getByText(/Đã thêm ý tưởng quà mới thành công/i)).toBeVisible({ timeout: 15_000 });
    await page.screenshot({ path: "tests/qa/artifacts/parity-local-drawer-added.png" });

    // ==========================================
    // 4. DESKTOP BOARD VIEW (/gifts/board -> /gifts?tab=status)
    // ==========================================
    await page.goto("/gifts/board");
    await page.waitForURL(url => url.searchParams.get("tab") === "status", { timeout: 15_000 });

    await expect(page.getByRole("heading", { name: "Trạng thái quà" })).toBeVisible();
    await expect(page.getByText("Từ một ý tưởng nhỏ đến khoảnh khắc trao đi.")).toBeVisible();
    await expect(page.getByText(/món quà đã qua ngày sự kiện/i)).toBeVisible();

    // 3 Kanban columns
    await expect(page.locator(".font-serif.font-semibold:has-text('Ý tưởng')")).toBeVisible();
    await expect(page.locator(".font-serif.font-semibold:has-text('Đang chuẩn bị')")).toBeVisible();
    await expect(page.locator(".font-serif.font-semibold:has-text('Đã trao')")).toBeVisible();

    // Overdue card prompt
    const overduePrompt = page.getByText(/Sự kiện đã qua, quà đã tới tay chưa\?/i);
    await expect(overduePrompt).toBeVisible();

    await page.screenshot({ path: "tests/qa/artifacts/parity-local-gifts-board.png", fullPage: true });

    // Test quick status dropdown change on the board: Change "Bình giữ nhiệt phong cách Bắc Âu" to "Đang chuẩn bị"
    const newlyAddedCard = page.locator("div").filter({ hasText: "Bình giữ nhiệt phong cách Bắc Âu" }).last();
    if (await newlyAddedCard.isVisible()) {
      const select = newlyAddedCard.locator("select");
      if (await select.isVisible()) {
        await select.selectOption("READY");
        await expect(page.getByText(/Đã chuyển sang Đang chuẩn bị/i)).toBeVisible({ timeout: 10_000 });
      }
    }
    await page.screenshot({ path: "tests/qa/artifacts/parity-local-board-interaction.png" });

    // ==========================================
    // 5. MOBILE VIEWPORT (390x844)
    // ==========================================
    await page.setViewportSize({ width: 390, height: 844 });

    // Mobile Library
    await page.goto("/gifts?tab=ideas");
    await expect(page.getByRole("heading", { name: "Quà tặng" })).toBeVisible({ timeout: 15_000 });
    await page.screenshot({ path: "tests/qa/artifacts/parity-local-mobile-library.png", fullPage: true });

    // Mobile Drawer
    await page.getByRole("button", { name: /Thêm ý tưởng mới/i }).click();
    const mobileDrawer = page.locator(".fixed.inset-y-0.right-0");
    await expect(mobileDrawer).toBeVisible({ timeout: 5000 });
    await page.screenshot({ path: "tests/qa/artifacts/parity-local-mobile-drawer.png" });
    await mobileDrawer.locator("button[title='Đóng'], button:has-text('Hủy')").first().click();

    // Mobile Board
    await page.getByRole("button", { name: /Trạng thái quà/i }).click();
    await expect(page.getByRole("heading", { name: "Trạng thái quà" })).toBeVisible({ timeout: 10_000 });
    await page.screenshot({ path: "tests/qa/artifacts/parity-local-mobile-board.png", fullPage: true });

    // ==========================================
    // 6. EVENTS FEATURE REQUIREMENTS CHECK (/events)
    // ==========================================
    await page.setViewportSize({ width: 1037, height: 900 });
    await page.goto("/events");
    await expect(page.getByRole("heading", { name: /Sự kiện\/dịp lễ/i })).toBeVisible({ timeout: 15_000 });

    const viewDetailBtnCount = await page.locator("button:has-text('Xem chi tiết')").count();
    console.log("Count of 'Xem chi tiết' buttons:", viewDetailBtnCount);

    const editBtn = page.locator("article button:has-text('Sửa')").first();
    if (await editBtn.isVisible()) {
      await editBtn.click();
      const editDialog = page.getByRole("dialog", { name: /Sửa sự kiện/i });
      await expect(editDialog).toBeVisible({ timeout: 10_000 });
      await page.screenshot({ path: "tests/qa/artifacts/parity-events-edit-modal.png" });
      await editDialog.getByRole("button", { name: "Hủy" }).click();
    }
    await page.screenshot({ path: "tests/qa/artifacts/parity-events-card.png" });
  });
});
