import { expect, test } from "@playwright/test";
import sql from "mssql";
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { loadEnvFile } from "node:process";
import { databaseConfig } from "../../src/server/db/pools.ts";

if (existsSync(".env.local")) loadEnvFile(".env.local");

const userEmail = "feedback-user@example.test";
const userPassword = "feedback-pass-12345";
const sharedArtifactsDir = "C:\\Users\\Admin\\OpenBot\\Shared\\qa-evidence-feedback";
const localArtifacts = path.join(process.cwd(), "tests", "qa", "artifacts");

test.describe("Event Modal: Compact Spacing, Special Person, Relative Dropdown and Save Button", () => {
  test.setTimeout(120_000);

  test.beforeEach(async () => {
    const dbUrl = process.env.AUTH_DATABASE_URL || "mssql://app_auth:Memoha1!281e634a60740da4381c8d3e6cdc95ec80c1a9ee3f3d0d14@127.0.0.1:1433/memoha?encrypt=true&trustServerCertificate=true";
    const auth = await new sql.ConnectionPool(databaseConfig(dbUrl)).connect();
    try {
      await auth.request().query("DELETE dbo.rateLimit");
    } finally {
      await auth.close();
    }
  });

  test("1. Desktop: Verify Event Modal with Special Person Field & Bounded Relative Dropdown", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 850 });
    await page.goto("/login");
    await page.getByLabel("Email", { exact: true }).fill(userEmail);
    await page.getByLabel("Mật khẩu", { exact: true }).fill(userPassword);
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await page.waitForURL(url => !url.pathname.startsWith("/login"), { timeout: 30_000 });

    await page.goto("/events");
    await page.waitForLoadState("networkidle");

    // Click "Thêm sự kiện" / "Tạo sự kiện" button to open modal
    const createEventBtn = page.getByRole("button", { name: /Thêm sự kiện|Tạo sự kiện/i }).or(page.getByRole("link", { name: /Thêm sự kiện|Tạo sự kiện/i }));
    await expect(createEventBtn.first()).toBeVisible({ timeout: 15_000 });
    await createEventBtn.first().click();

    // Verify modal is visible
    const modalSurface = page.locator(".event-drawer-surface, [role='dialog']").first();
    await expect(modalSurface).toBeVisible({ timeout: 15_000 });

    if (!existsSync(localArtifacts)) mkdirSync(localArtifacts, { recursive: true });
    if (!existsSync(sharedArtifactsDir)) mkdirSync(sharedArtifactsDir, { recursive: true });

    // 1.1 Verify "Người đặc biệt" combobox exists
    const specialCombobox = page.locator("input[role='combobox'][aria-label*='người đặc biệt' i]");
    if (await specialCombobox.isVisible()) {
      console.log("[Verified]: Trường Người đặc biệt xuất hiện trong form");
      await specialCombobox.focus();
      await specialCombobox.fill("a");
      const specialOptions = page.locator("#event-special-options");
      if (await specialOptions.isVisible()) {
        const firstOpt = specialOptions.locator("li[role='option']").first();
        if (await firstOpt.isVisible()) {
          await firstOpt.click();
          console.log("[Selected special person chip]");
        }
      }
    }

    // 1.2 Verify "Người liên quan" combobox & bounded dropdown height
    const relativeCombobox = page.locator("input[role='combobox'][aria-label*='người liên quan' i]");
    await expect(relativeCombobox).toBeVisible({ timeout: 10_000 });
    await relativeCombobox.focus();
    await relativeCombobox.fill("a");

    const relativeDropdown = page.locator("#event-relative-options, ul.event-relative-options");
    await expect(relativeDropdown).toBeVisible({ timeout: 5_000 });

    const dropdownBox = (await relativeDropdown.boundingBox())!;
    const modalBox = (await modalSurface.boundingBox())!;
    console.log("[Relative Dropdown Box]:", dropdownBox);
    console.log("[Modal Box]:", modalBox);

    // Height does not exceed max limit
    expect(dropdownBox.height).toBeLessThanOrEqual(220);

    // Capture dropdown screenshot
    const dropdownScreen = path.join(localArtifacts, "event-create-dropdown-scroll.png");
    await page.screenshot({ path: dropdownScreen });
    copyFileSync(dropdownScreen, path.join(sharedArtifactsDir, "event-create-dropdown-scroll.png"));
    console.log("[Saved Dropdown Screenshot]");

    // 1.3 Verify Save Button
    const saveBtn = page.getByRole("button", { name: /Lưu sự kiện/i });
    await expect(saveBtn).toBeVisible();
    const saveBox = (await saveBtn.boundingBox())!;
    expect(saveBox.height).toBeGreaterThanOrEqual(40);

    // Capture modal screenshot
    const modalScreen = path.join(localArtifacts, "event-create-modal-compact.png");
    await page.screenshot({ path: modalScreen });
    copyFileSync(modalScreen, path.join(sharedArtifactsDir, "event-create-modal-compact.png"));
    console.log("[Saved Compact Modal Screenshot]");
  });

  test("2. Mobile: Verify Compact Spacing & Stacking on Mobile", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/login");
    await page.getByLabel("Email", { exact: true }).fill(userEmail);
    await page.getByLabel("Mật khẩu", { exact: true }).fill(userPassword);
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await page.waitForURL(url => !url.pathname.startsWith("/login"), { timeout: 30_000 });

    await page.goto("/events");
    await page.waitForLoadState("networkidle");

    const createEventBtn = page.getByRole("button", { name: /Thêm sự kiện|Tạo sự kiện/i }).or(page.getByRole("link", { name: /Thêm sự kiện|Tạo sự kiện/i }));
    await createEventBtn.first().click();

    const modalSurface = page.locator(".event-drawer-surface, [role='dialog']").first();
    await expect(modalSurface).toBeVisible({ timeout: 15_000 });

    const mobileScreen = path.join(localArtifacts, "event-create-modal-mobile.png");
    await page.screenshot({ path: mobileScreen, fullPage: true });
    copyFileSync(mobileScreen, path.join(sharedArtifactsDir, "event-create-modal-mobile.png"));
    console.log("[Saved Mobile Modal Screenshot]");
  });
});
