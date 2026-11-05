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

test.describe("Case Dashboard Layout and Sidebar Rename Verification", () => {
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

  test("1. Desktop: Verify Sidebar Rename Dashboard and Right-Column Calendar/Notes Stacking", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 850 });
    await page.goto("/login");
    await page.getByLabel("Email", { exact: true }).fill(userEmail);
    await page.getByLabel("Mật khẩu", { exact: true }).fill(userPassword);
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await page.waitForURL(url => !url.pathname.startsWith("/login"), { timeout: 30_000 });

    await page.goto("/home");
    await page.waitForLoadState("networkidle");

    // 1.1 Verify Sidebar rename to 'Dashboard'
    const sidebarLink = page.locator("aside nav a[href='/home']");
    await expect(sidebarLink).toBeVisible({ timeout: 15_000 });
    const sidebarText = (await sidebarLink.innerText()).trim();
    console.log("[Desktop Sidebar Item Text]:", sidebarText);
    expect(sidebarText).toContain("Dashboard");
    expect(sidebarText).not.toContain("Góc Bình Yên");

    // 1.2 Verify Right Column Widgets: Mini Calendar & Interactive Notes
    const calendarWidget = page.locator("section[aria-label='Lịch tháng']");
    const notesWidget = page.locator("section[aria-labelledby='quick-note-heading']");

    await expect(calendarWidget).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(1000);
    await expect(notesWidget).toBeVisible({ timeout: 15_000 });

    const calBox = (await calendarWidget.boundingBox())!;
    const notesBox = (await notesWidget.boundingBox())!;

    console.log("[Desktop Calendar BoundingBox]:", calBox);
    console.log("[Desktop Notes BoundingBox]:", notesBox);

    // Mini Calendar widget is not clipped at top margin
    expect(calBox.y).toBeGreaterThanOrEqual(64); // Top header is h-16 (64px)

    // Mini calendar sits completely ABOVE interactive notes widget without overlap
    const verticalGap = notesBox.y - (calBox.y + calBox.height);
    console.log("[Desktop Vertical Gap between Calendar and Notes]:", verticalGap, "px");
    expect(verticalGap).toBeGreaterThanOrEqual(0);

    // Save desktop screenshot
    const localArtifacts = path.join(process.cwd(), "tests", "qa", "artifacts");
    if (!existsSync(localArtifacts)) mkdirSync(localArtifacts, { recursive: true });
    if (!existsSync(sharedArtifactsDir)) mkdirSync(sharedArtifactsDir, { recursive: true });

    const desktopScreenPath = path.join(localArtifacts, "dashboard-desktop.png");
    await page.screenshot({ path: desktopScreenPath, fullPage: true });

    const sharedDesktopPath = path.join(sharedArtifactsDir, "dashboard-desktop.png");
    copyFileSync(desktopScreenPath, sharedDesktopPath);
    console.log("[Screenshot Saved]:", sharedDesktopPath);
  });

  test("2. Mobile: Verify Mobile Dock Dashboard and Vertical Stacking Flow", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/login");
    await page.getByLabel("Email", { exact: true }).fill(userEmail);
    await page.getByLabel("Mật khẩu", { exact: true }).fill(userPassword);
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await page.waitForURL(url => !url.pathname.startsWith("/login"), { timeout: 30_000 });

    await page.goto("/home");
    await page.waitForLoadState("networkidle");

    // 2.1 Verify Mobile Dock item text
    const mobileDockLink = page.locator("nav.mobile-navigation-dock a[href='/home']");
    await expect(mobileDockLink).toBeVisible({ timeout: 15_000 });
    const mobileDockText = (await mobileDockLink.innerText()).trim();
    console.log("[Mobile Dock Item Text]:", mobileDockText);
    expect(mobileDockText).toContain("Dashboard");
    expect(mobileDockText).not.toContain("Góc Bình Yên");

    // 2.2 Verify Mobile flow order & no overlap
    const calendarWidget = page.locator("section[aria-label='Lịch tháng']");
    const notesWidget = page.locator("section[aria-labelledby='quick-note-heading']");

    await expect(calendarWidget).toBeVisible({ timeout: 15_000 });
    await page.locator("#quick-note-heading").scrollIntoViewIfNeeded();
    await expect(notesWidget).toBeVisible({ timeout: 15_000 });

    const calBox = (await calendarWidget.boundingBox())!;
    const notesBox = (await notesWidget.boundingBox())!;

    console.log("[Mobile Calendar BoundingBox]:", calBox);
    console.log("[Mobile Notes BoundingBox]:", notesBox);

    // Stacking verification on mobile (Calendar is order-2, Notes is order-3)
    const mobileGap = notesBox.y - (calBox.y + calBox.height);
    console.log("[Mobile Vertical Gap between Calendar and Notes]:", mobileGap, "px");
    expect(mobileGap).toBeGreaterThanOrEqual(0);

    // Save mobile screenshot
    const localArtifacts = path.join(process.cwd(), "tests", "qa", "artifacts");
    const mobileScreenPath = path.join(localArtifacts, "dashboard-mobile.png");
    await page.screenshot({ path: mobileScreenPath, fullPage: true });

    const sharedMobilePath = path.join(sharedArtifactsDir, "dashboard-mobile.png");
    console.log("[Screenshot Saved]:", sharedMobilePath);
  });
});
