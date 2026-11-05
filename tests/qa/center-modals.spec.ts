import { expect, test } from "@playwright/test";
import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools.ts";

const userEmail = "feedback-user@example.test";
const userPassword = "feedback-pass-12345";
const adminEmail = "catalog-admin@example.test";
const adminPassword = "catalog-pass-12345";

test.describe("Center Modals & Events QA Verification (BUILD: zk7LDjeepKOQKBoIAyDpZ)", () => {
  test.setTimeout(180_000);

  test.beforeEach(async () => {
    const auth = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
    try {
      await auth.request().query("DELETE dbo.rateLimit");
    } finally {
      await auth.close();
    }
  });

  test("1. Verify Gifts Modal Centering, Backdrop & Mobile", async ({ page }) => {
    // Login as normal user
    await page.setViewportSize({ width: 1200, height: 850 });
    await page.goto("/login");
    await page.getByLabel("Email", { exact: true }).fill(userEmail);
    await page.getByLabel("Mật khẩu", { exact: true }).fill(userPassword);
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await page.waitForURL(url => !url.pathname.startsWith("/login"), { timeout: 30_000 });

    // Navigate to /gifts
    await page.goto("/gifts");
    await expect(page.getByRole("heading", { name: "Quà tặng" })).toBeVisible({ timeout: 15_000 });

    // Open "Thêm ý tưởng mới"
    const addIdeaBtn = page.getByRole("button", { name: /Thêm ý tưởng mới/i });
    await expect(addIdeaBtn).toBeVisible();
    await addIdeaBtn.click();

    // Verify modal container and centering
    const modalSurface = page.locator("#gift-drawer-form").locator("..");
    await expect(modalSurface).toBeVisible({ timeout: 10_000 });

    const viewport = page.viewportSize()!;
    const box = (await modalSurface.boundingBox())!;
    expect(box).not.toBeNull();
    const leftMargin = box.x;
    const rightMargin = viewport.width - (box.x + box.width);
    console.log(`[Gifts Desktop] Viewport: ${viewport.width}x${viewport.height}, Box X: ${box.x}, W: ${box.width}, Left: ${leftMargin}, Right: ${rightMargin}`);
    expect(Math.abs(leftMargin - rightMargin)).toBeLessThanOrEqual(10); // Perfectly centered horizontally

    // Verify backdrop and rounded corners
    const backdrop = page.locator(".fixed.inset-0.bg-black\\/60.backdrop-blur-sm, .fixed.inset-0.bg-black\\/40");
    await expect(backdrop.first()).toBeVisible();

    // Save desktop screenshot
    await page.screenshot({
      path: "tests/qa/artifacts/center-modal-gifts-desktop.png",
      fullPage: false,
    });

    // Mobile Viewport (390x844)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(400);
    const mobileBox = (await modalSurface.boundingBox())!;
    console.log(`[Gifts Mobile] Viewport: 390x844, Box X: ${mobileBox.x}, W: ${mobileBox.width}`);
    expect(mobileBox.x).toBeGreaterThanOrEqual(8); // Not cut off at edge
    await page.screenshot({
      path: "tests/qa/artifacts/center-modal-gifts-mobile.png",
      fullPage: false,
    });

    // Close modal
    await page.locator("button[title='Đóng']").click();
    await expect(modalSurface).toBeHidden();
  });

  test("2. Verify Events Cards (No Xem Chi Tiết) & Sửa Form Relatives & Create Center Modal", async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 850 });
    await page.goto("/login");
    await page.getByLabel("Email", { exact: true }).fill(userEmail);
    await page.getByLabel("Mật khẩu", { exact: true }).fill(userPassword);
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await page.waitForURL(url => !url.pathname.startsWith("/login"), { timeout: 30_000 });

    // Navigate to /events
    await page.goto("/events");
    await expect(page.locator("h1:has-text('Sự kiện')")).toBeVisible({ timeout: 15_000 });

    // 2.1 Verify card actions: NO "Xem chi tiết" button
    const detailButtons = page.locator("button:has-text('Xem chi tiết'), a:has-text('Xem chi tiết')");
    const detailCount = await detailButtons.count();
    console.log(`[Events] Count of 'Xem chi tiết' buttons: ${detailCount}`);
    expect(detailCount).toBe(0);

    // Verify existing buttons: Sửa, Xóa, Đánh dấu đã diễn ra
    const editBtn = page.locator(".event-card-actions button.event-detail-action").first();
    const deleteBtn = page.locator(".event-card-actions button.event-delete-action").first();
    await expect(editBtn).toBeVisible();
    await expect(deleteBtn).toBeVisible();
    await expect(editBtn).toHaveText(/Sửa/);
    await expect(deleteBtn).toHaveText(/Xóa/);

    // Take screenshot of Event Card
    const eventCard = page.locator(".event-card").first();
    await eventCard.screenshot({
      path: "tests/qa/artifacts/events-card-no-detail.png",
    });

    // 2.2 Test "Tạo sự kiện mới" Center Modal
    const createEventBtn = page.locator(".event-create-link").first();
    await createEventBtn.click();

    const createModalSurface = page.locator(".event-drawer-surface");
    await expect(createModalSurface).toBeVisible({ timeout: 10_000 });

    const viewport = page.viewportSize()!;
    const box = (await createModalSurface.boundingBox())!;
    const leftMargin = box.x;
    const rightMargin = viewport.width - (box.x + box.width);
    console.log(`[Events Create Desktop] Viewport: ${viewport.width}x${viewport.height}, Box X: ${box.x}, W: ${box.width}, Left: ${leftMargin}, Right: ${rightMargin}`);
    expect(Math.abs(leftMargin - rightMargin)).toBeLessThanOrEqual(10); // Center modal

    // Verify backdrop
    const createBackdrop = page.locator(".event-drawer-backdrop");
    await expect(createBackdrop).toBeVisible();

    await page.screenshot({
      path: "tests/qa/artifacts/center-modal-events-create-desktop.png",
      fullPage: false,
    });

    // Mobile Viewport for Create Event
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(400);
    await page.screenshot({
      path: "tests/qa/artifacts/center-modal-events-create-mobile.png",
      fullPage: false,
    });

    // Back to /events
    await page.setViewportSize({ width: 1200, height: 850 });
    await page.goto("/events");
    await expect(page.locator("h1:has-text('Sự kiện')")).toBeVisible({ timeout: 15_000 });

    // 2.3 Test "Sửa sự kiện" Center Modal & Relatives Picker
    await editBtn.click();
    const editModal = page.locator(".events-edit-dialog");
    await expect(editModal).toBeVisible({ timeout: 10_000 });

    // Verify center position
    const editBox = (await editModal.boundingBox())!;
    const editLeft = editBox.x;
    const editRight = viewport.width - (editBox.x + editBox.width);
    console.log(`[Events Edit Desktop] Box X: ${editBox.x}, W: ${editBox.width}, Left: ${editLeft}, Right: ${editRight}`);
    expect(Math.abs(editLeft - editRight)).toBeLessThanOrEqual(10);

    // Verify "Người liên quan" UX: search input combobox + chips
    const relativeInput = editModal.locator("input[role='combobox'][aria-label='Tìm người liên quan']");
    await expect(relativeInput).toBeVisible();
    await expect(relativeInput).toHaveAttribute("placeholder", "Tìm theo tên hoặc biệt danh…");

    // Check if chips container exists
    const chipsContainer = editModal.locator(".event-relative-chips");
    await expect(chipsContainer).toBeVisible();

    // Type in combobox to trigger dropdown
    await relativeInput.fill("Linh");
    await page.waitForTimeout(300);

    await page.screenshot({
      path: "tests/qa/artifacts/events-edit-modal-center-relatives.png",
      fullPage: false,
    });

    // Close edit modal
    await editModal.locator("button[aria-label='Đóng chỉnh sửa sự kiện']").click();
    await expect(editModal).toBeHidden();
  });

  test("3. Verify Catalog Modal Centering, Backdrop & Mobile", async ({ page }) => {
    // Login as Catalog Admin
    await page.setViewportSize({ width: 1200, height: 850 });
    await page.goto("/login");
    await page.getByLabel("Email", { exact: true }).fill(adminEmail);
    await page.getByLabel("Mật khẩu", { exact: true }).fill(adminPassword);
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await page.waitForURL(url => !url.pathname.startsWith("/login"), { timeout: 30_000 });

    // Navigate to /catalog
    await page.goto("/catalog");
    await expect(page.getByRole("heading", { name: "Danh mục quà tặng" })).toBeVisible({ timeout: 15_000 });

    // Click "Thêm quà tặng" button
    const addCatalogBtn = page.locator(".catalog-add-btn").first();
    await expect(addCatalogBtn).toBeVisible();
    await addCatalogBtn.click();

    // Verify modal is centered
    const catalogModal = page.locator(".catalog-drawer-surface");
    await expect(catalogModal).toBeVisible({ timeout: 10_000 });

    const viewport = page.viewportSize()!;
    const box = (await catalogModal.boundingBox())!;
    const leftMargin = box.x;
    const rightMargin = viewport.width - (box.x + box.width);
    console.log(`[Catalog Desktop] Viewport: ${viewport.width}x${viewport.height}, Box X: ${box.x}, W: ${box.width}, Left: ${leftMargin}, Right: ${rightMargin}`);
    expect(Math.abs(leftMargin - rightMargin)).toBeLessThanOrEqual(10); // Center modal

    // Verify backdrop
    const catalogBackdrop = page.locator(".catalog-drawer-backdrop");
    await expect(catalogBackdrop).toBeVisible();

    await page.screenshot({
      path: "tests/qa/artifacts/center-modal-catalog-desktop.png",
      fullPage: false,
    });

    // Mobile Viewport (390x844)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(400);
    const mobileBox = (await catalogModal.boundingBox())!;
    console.log(`[Catalog Mobile] Viewport: 390x844, Box X: ${mobileBox.x}, W: ${mobileBox.width}`);
    expect(mobileBox.x).toBeGreaterThanOrEqual(8);

    await page.screenshot({
      path: "tests/qa/artifacts/center-modal-catalog-mobile.png",
      fullPage: false,
    });

    // Close modal
    await catalogModal.locator("button.catalog-drawer-close").click();
    await expect(catalogModal).toBeHidden();
  });
});
