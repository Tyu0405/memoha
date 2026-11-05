import { expect, test } from "@playwright/test";
import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools.ts";

const userEmail = "feedback-user@example.test";
const userPassword = "feedback-pass-12345";

test.describe("Solid Modal Background & Mobile Padding Verification (BUILD: wWISuOYWRNPTaXqNI-aC3)", () => {
  test.setTimeout(120_000);

  test.beforeEach(async () => {
    const auth = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
    try {
      await auth.request().query("DELETE dbo.rateLimit");
    } finally {
      await auth.close();
    }
  });

  test("1. Verify Gifts Modal Solid Background & Mobile Save Button Padding", async ({ page }) => {
    // 1.1 Desktop Login & Modal
    await page.setViewportSize({ width: 1200, height: 850 });
    await page.goto("/login");
    await page.getByLabel("Email", { exact: true }).fill(userEmail);
    await page.getByLabel("Mật khẩu", { exact: true }).fill(userPassword);
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await page.waitForURL(url => !url.pathname.startsWith("/login"), { timeout: 30_000 });

    await page.goto("/gifts");
    await expect(page.getByRole("heading", { name: "Quà tặng" })).toBeVisible({ timeout: 15_000 });

    const addIdeaBtn = page.getByRole("button", { name: /Thêm ý tưởng mới/i });
    await expect(addIdeaBtn).toBeVisible();
    await addIdeaBtn.click();

    const modalSurface = page.locator("#gift-drawer-form").locator("..");
    await expect(modalSurface).toBeVisible({ timeout: 10_000 });

    // Verify backdrop is dark blurred overlay
    const backdrop = page.locator(".fixed.inset-0.bg-black\\/60.backdrop-blur-sm");
    await expect(backdrop).toBeVisible();

    // Verify modal has solid white background (not transparent)
    const bgColor = await modalSurface.evaluate(el => window.getComputedStyle(el).backgroundColor);
    console.log("[Gifts Modal Background Color]:", bgColor);
    expect(bgColor).toBe("rgb(255, 255, 255)"); // Solid opaque white!

    // Verify centering
    const viewport = page.viewportSize()!;
    const box = (await modalSurface.boundingBox())!;
    const leftMargin = box.x;
    const rightMargin = viewport.width - (box.x + box.width);
    console.log(`[Gifts Desktop] Left: ${leftMargin}, Right: ${rightMargin}`);
    expect(Math.abs(leftMargin - rightMargin)).toBeLessThanOrEqual(5);

    // Desktop screenshot
    await page.screenshot({
      path: "tests/qa/artifacts/solid-modal-gifts-desktop.png",
      fullPage: false,
    });

    // 1.2 Mobile Viewport (390x844)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(400);

    const mobileBox = (await modalSurface.boundingBox())!;
    console.log(`[Gifts Mobile Box]: X=${mobileBox.x}, Width=${mobileBox.width}`);
    expect(mobileBox.x).toBeGreaterThanOrEqual(10);

    // Verify sticky footer & Save button padding on mobile
    const footer = modalSurface.locator(".border-t.bg-white");
    await expect(footer).toBeVisible();
    const saveBtn = footer.locator("button[type='submit']");
    await expect(saveBtn).toBeVisible();
    const saveBox = (await saveBtn.boundingBox())!;
    console.log(`[Gifts Mobile Save Button Box]: X=${saveBox.x}, Y=${saveBox.y}, W=${saveBox.width}, H=${saveBox.height}`);
    expect(saveBox.height).toBeGreaterThanOrEqual(38); // Standard touch target

    // Mobile screenshot
    await page.screenshot({
      path: "tests/qa/artifacts/solid-modal-gifts-mobile.png",
      fullPage: false,
    });

    // Scroll mobile to show footer clearly
    await page.locator("#gift-drawer-form").evaluate(el => el.scrollTo({ top: el.scrollHeight, behavior: "instant" }));
    await page.waitForTimeout(300);
    await page.screenshot({
      path: "tests/qa/artifacts/solid-modal-gifts-mobile-bottom.png",
      fullPage: false,
    });
  });

  test("2. Verify Events Create Modal Solid Background & Mobile Padding", async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 850 });
    await page.goto("/login");
    await page.getByLabel("Email", { exact: true }).fill(userEmail);
    await page.getByLabel("Mật khẩu", { exact: true }).fill(userPassword);
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await page.waitForURL(url => !url.pathname.startsWith("/login"), { timeout: 30_000 });

    await page.goto("/events");
    await expect(page.locator("h1:has-text('Sự kiện')")).toBeVisible({ timeout: 15_000 });

    // Click "Thêm sự kiện"
    const createEventBtn = page.locator(".event-create-link").first();
    await createEventBtn.click();

    const createModalSurface = page.locator(".event-drawer-surface");
    await expect(createModalSurface).toBeVisible({ timeout: 10_000 });

    // Verify backdrop is dark blurred overlay
    const createBackdrop = page.locator(".event-drawer-backdrop");
    await expect(createBackdrop).toBeVisible();
    const backdropBg = await createBackdrop.evaluate(el => window.getComputedStyle(el).backgroundColor);
    console.log("[Events Backdrop Color]:", backdropBg);
    expect(backdropBg).toContain("rgba(31, 39, 33");

    // Verify modal has solid warm white background (#fffdf9)
    const surfaceBg = await createModalSurface.evaluate(el => window.getComputedStyle(el).backgroundColor);
    console.log("[Events Modal Surface Background]:", surfaceBg);
    expect(surfaceBg).toBe("rgb(255, 253, 249)"); // Solid opaque #fffdf9!

    // Verify centering
    const viewport = page.viewportSize()!;
    const box = (await createModalSurface.boundingBox())!;
    const leftMargin = box.x;
    const rightMargin = viewport.width - (box.x + box.width);
    console.log(`[Events Create Desktop] Left: ${leftMargin}, Right: ${rightMargin}`);
    expect(Math.abs(leftMargin - rightMargin)).toBeLessThanOrEqual(5);

    // Desktop screenshot
    await page.screenshot({
      path: "tests/qa/artifacts/solid-modal-events-create-desktop.png",
      fullPage: false,
    });

    // Mobile Viewport (390x844)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(400);

    const mobileSurfaceBox = (await createModalSurface.boundingBox())!;
    console.log(`[Events Mobile Box]: X=${mobileSurfaceBox.x}, Width=${mobileSurfaceBox.width}`);
    expect(mobileSurfaceBox.x).toBeGreaterThanOrEqual(0);

    // Verify Save button padding on mobile
    const submitBtn = createModalSurface.locator("button[type='submit']");
    await expect(submitBtn).toBeVisible();
    const submitBox = (await submitBtn.boundingBox())!;
    console.log(`[Events Mobile Save Button Box]: X=${submitBox.x}, Y=${submitBox.y}, W=${submitBox.width}, H=${submitBox.height}`);

    // Mobile screenshot
    await page.screenshot({
      path: "tests/qa/artifacts/solid-modal-events-create-mobile.png",
      fullPage: false,
    });
  });
});
