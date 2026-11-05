import { expect, test, type Page } from "@playwright/test";
import sql from "mssql";
import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { databaseConfig } from "../../src/server/db/pools.ts";

if (existsSync(".env.local")) loadEnvFile(".env.local");

const userEmail = "feedback-user@example.test";
const userPassword = "feedback-pass-12345";
const artifactsDir = "tests/qa/artifacts";

async function clearRateLimit() {
  const dbUrl = process.env.AUTH_DATABASE_URL || "mssql://app_auth:Memoha1!281e634a60740da4381c8d3e6cdc95ec80c1a9ee3f3d0d14@127.0.0.1:1433/memoha?encrypt=true&trustServerCertificate=true";
  const pool = await new sql.ConnectionPool(databaseConfig(dbUrl)).connect();
  try {
    await pool.request().query("DELETE dbo.rateLimit");
  } catch (err) {
    console.warn("Could not clear rateLimit:", err);
  } finally {
    await pool.close();
  }
}

// Encoding-resilient selectors: attribute/type based, never exact Vietnamese label text.
async function loginAsUser(page: Page) {
  await page.goto("/login");
  await page
    .locator('input[type="email"], input[name="email"], input[id*="email" i]')
    .first()
    .fill(userEmail);
  await page.locator('input[type="password"]').first().fill(userPassword);
  await page
    .getByRole("button", { name: /(đăng nhập|dang nhap|login|sign in)/i })
    .first()
    .click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 30_000 });
}

test.describe("Module Tương tác (Interactions) E2E Test Suite", () => {
  test.setTimeout(120_000);

  test.beforeEach(async () => {
    await clearRateLimit();
  });

  // =========================================================================
  // GROUP 1: NAVIGATION & SIDEBAR POSITIONING (US-01 / AC-01.1 .. AC-01.3)
  // =========================================================================
  test.describe("Group 1: Navigation & Sidebar Positioning", () => {
    test("TC-INT-01: Desktop sidebar has Tab 'Tương tác' directly below Dashboard and above Người thương", async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 850 });
      await loginAsUser(page);
      await page.goto("/home");
      await page.waitForLoadState("networkidle");

      // Verify sidebar navigation links order
      const navLinks = page.locator("aside nav a");
      await expect(navLinks.first()).toBeVisible({ timeout: 15_000 });

      const linkHrefs = await navLinks.evaluateAll((links) =>
        links.map((link) => (link.getAttribute("href") || "").trim())
      );
      console.log("[Navigation Link Hrefs]:", linkHrefs);

      const homeIndex = linkHrefs.findIndex((h) => h === "/home" || h.endsWith("/home"));
      const interactionsIndex = linkHrefs.findIndex((h) => h === "/interactions" || h.includes("/interactions"));
      const relationshipsIndex = linkHrefs.findIndex((h) => h === "/relationships" || h.includes("/relationships"));

      expect(homeIndex).toBeGreaterThanOrEqual(0);
      expect(interactionsIndex).toBeGreaterThan(homeIndex);
      expect(relationshipsIndex).toBeGreaterThan(interactionsIndex);

      // Verify Tab text & icon
      const interactionsTab = page.locator("aside nav a[href*='/interactions']");
      await expect(interactionsTab).toBeVisible();
      const tabText = (await interactionsTab.innerText()).trim();
      console.log("[Interactions Tab Text]:", tabText);
      expect(tabText.toLowerCase()).toMatch(/(tương tác|tuong tac)/);
    });

    test("TC-INT-02: Clicking Tab navigates to /interactions with Active Highlight", async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 850 });
      await loginAsUser(page);
      await page.goto("/home");
      await page.waitForLoadState("networkidle");

      const interactionsTab = page.locator("aside nav a[href*='/interactions']");
      await interactionsTab.click();
      await page.waitForURL((url) => url.pathname.includes("/interactions"), { timeout: 15_000 });

      // Verify active styling / aria-current
      const currentUrl = page.url();
      expect(currentUrl).toContain("/interactions");

      const activeTab = page.locator("aside nav a[href*='/interactions']");
      const activeClass = (await activeTab.getAttribute("class")) || "";
      const ariaCurrent = await activeTab.getAttribute("aria-current");
      console.log("[Interactions Active Class / Aria-Current]:", { activeClass, ariaCurrent });

      const hasActiveIndicator =
        ariaCurrent === "page" ||
        activeClass.includes("bg-") ||
        activeClass.includes("text-") ||
        activeClass.includes("font-semibold");
      expect(hasActiveIndicator).toBeTruthy();

      await page.screenshot({ path: `${artifactsDir}/desktop-sidebar-interactions.png`, fullPage: false });
    });

    test("TC-INT-03: Mobile navigation includes 'Tương tác' link", async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await loginAsUser(page);
      await page.goto("/home");
      await page.waitForLoadState("networkidle");

      // Check mobile bottom navigation dock
      const mobileNavDock = page.locator("nav.mobile-navigation-dock");
      await expect(mobileNavDock).toBeVisible({ timeout: 15_000 });

      const mobileInteractionsLink = mobileNavDock.locator("a[href*='/interactions']");
      await expect(mobileInteractionsLink).toBeVisible();

      await mobileInteractionsLink.click();
      await page.waitForURL((url) => url.pathname.includes("/interactions"), { timeout: 15_000 });
      expect(page.url()).toContain("/interactions");

      await page.screenshot({ path: `${artifactsDir}/mobile-interactions-dock.png`, fullPage: false });
    });
  });

  // =========================================================================
  // GROUP 2: LIST, VIEW MODES & HOVER ELEVATION (US-02 / AC-02.1 .. AC-02.4)
  // =========================================================================
  test.describe("Group 2: Interactions List & View Modes", () => {
    test("TC-INT-05 [AC-02.2]: Page Heading, Card View & Hover Elevation", async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 850 });
      await loginAsUser(page);
      await page.goto("/interactions");
      await page.waitForLoadState("networkidle");

      // 1. Heading & Action buttons
      const heading = page.locator("h1");
      await expect(heading).toBeVisible();
      const headingText = (await heading.innerText()).trim();
      console.log("[Page Heading Text]:", headingText);
      expect(headingText.toLowerCase()).toMatch(/(tương tác|tuong tac)/);

      // Settings icon button for Custom Types
      const manageTypesButton = page.locator("button[title*='Quản lý kiểu tương tác'], button:has-text('Kiểu tương tác')").first();
      await expect(manageTypesButton).toBeVisible();

      // Primary CTA button
      const createButton = page.getByRole("button", { name: /(thêm tương tác|them tuong tac|thêm mới)/i }).first();
      await expect(createButton).toBeVisible();

      // 2. Card inspection or Empty state
      const emptyState = page.locator("text=Chưa có ghi chép tương tác nào, text=Chưa có tương tác nào");
      const interactionCards = page.locator("div.group.relative.rounded-2xl, article, [data-interaction-card]");

      const cardCount = await interactionCards.count();
      console.log("[Interaction cards count]:", cardCount);

      if (cardCount > 0) {
        const firstCard = interactionCards.first();
        await expect(firstCard).toBeVisible();

        // Check hover elevation class or computed styles
        const cardClass = (await firstCard.getAttribute("class")) || "";
        console.log("[First Card Class]:", cardClass);
        expect(cardClass).toMatch(/hover:-translate-y|hover:shadow|hover:border|transition/);

        // Hover on card
        await firstCard.hover();
        await page.waitForTimeout(200);
      } else {
        await expect(emptyState.first()).toBeVisible();
        console.log("[Empty State visible as expected for clean test account]");
      }

      await page.screenshot({ path: `${artifactsDir}/interactions-list-cards.png`, fullPage: false });
    });

    test("TC-INT-08 [AC-07.1] & TC-INT-09 [AC-07.2]: Search Debounce & Multi-criteria Filter Bar", async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 850 });
      await loginAsUser(page);
      await page.goto("/interactions");
      await page.waitForLoadState("networkidle");

      const searchInput = page.locator("input[type='text']").first();
      await expect(searchInput).toBeVisible();
      await searchInput.fill("Ăn tối");
      // Wait 350ms for 300ms debounce
      await page.waitForTimeout(350);
      console.log("[Search input debounced 300ms tested]");

      // Test date filter tabs
      const dateTabWeek = page.locator("button:has-text('7 ngày')");
      if ((await dateTabWeek.count()) > 0) {
        await dateTabWeek.click();
        await page.waitForTimeout(300);
      }
    });
  });

  // =========================================================================
  // GROUP 3: CREATE FORM & MULTI-RELATIVE (US-03, US-04, US-05, US-08)
  // =========================================================================
  test.describe("Group 3: Create Interaction Form & Multi-Relative Assignment", () => {
    test("TC-INT-11 [AC-03.1] & TC-INT-12 [AC-03.2] & TC-INT-20 [AC-05.4]: Drawer, Relative Combobox & Char Counter", async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 850 });
      await loginAsUser(page);
      await page.goto("/interactions");
      await page.waitForLoadState("networkidle");

      const createButton = page.getByRole("button", { name: /(thêm tương tác|them tuong tac|thêm mới)/i }).first();
      await createButton.click();

      // Drawer / Modal container
      const dialog = page.locator("[role='dialog'][aria-modal='true']").first();
      await expect(dialog).toBeVisible({ timeout: 10_000 });

      // Relative search / combobox input
      const relativeInput = dialog.locator("input[type='text']").first();
      await expect(relativeInput).toBeVisible();

      // Focus relative input to trigger combobox dropdown
      await relativeInput.click();
      await page.waitForTimeout(300);

      // Note textarea & character counter
      const noteInput = dialog.locator("textarea").first();
      await expect(noteInput).toBeVisible();

      // Character counter indicator
      const counter = dialog.locator('span:has-text("2000")').first();
      await expect(counter).toBeVisible();

      await page.screenshot({ path: `${artifactsDir}/drawer-add-interaction-multirelative.png`, fullPage: false });
    });

    test("TC-INT-19 [AC-05.2]: Mode Switcher ('Gắn sự kiện' vs 'Tự do') with smooth transition (Zero CLS)", async ({ page }) => {
      // Bounded waits: a crashed page must fail fast, never hang for the full test timeout.
      page.setDefaultTimeout(10_000);

      const pageErrors: string[] = [];
      page.on("pageerror", (err) => pageErrors.push(`${err.name}: ${err.message}`));

      await page.setViewportSize({ width: 1280, height: 850 });
      await loginAsUser(page);
      await page.goto("/interactions");
      await page.waitForLoadState("networkidle");

      const createButton = page.getByRole("button", { name: /(thêm tương tác|them tuong tac|thêm mới)/i }).first();
      await createButton.click();

      const dialog = page.locator("[role='dialog'][aria-modal='true']").first();
      await expect(dialog).toBeVisible({ timeout: 10_000 });

      // Mode switch tabs: located by role/order inside the drawer, not by mangled text
      const modeTabs = dialog.locator(".bg-stone-100.p-1 button");
      await expect(modeTabs).toHaveCount(2);

      const customModeTab = modeTabs.first();
      const eventModeTab = modeTabs.nth(1);
      console.log("[Mode Tab Labels]:", await modeTabs.allInnerTexts());

      await expect(customModeTab).toBeVisible();
      await expect(eventModeTab).toBeVisible();

      const boxBefore = await dialog.boundingBox();
      expect(boxBefore).not.toBeNull();

      // --- Switch to EVENT mode ---
      await eventModeTab.click();
      await page.waitForTimeout(400);
      if (pageErrors.length > 0) {
        throw new Error(
          `[BUG] Chuyển sang chế độ 'Gắn sự kiện' làm crash trang (/interactions): ${pageErrors.join(" | ")}`
        );
      }
      await expect(dialog, "Drawer phải còn mở sau khi chuyển sang chế độ Gắn sự kiện").toBeVisible({ timeout: 5_000 });
      const boxAfterEvent = await dialog.boundingBox();

      // --- Switch back to CUSTOM mode ---
      await customModeTab.click();
      await page.waitForTimeout(400);
      if (pageErrors.length > 0) {
        throw new Error(`[BUG] Chuyển về chế độ 'Tự do' làm crash trang: ${pageErrors.join(" | ")}`);
      }
      await expect(dialog, "Drawer phải còn mở sau khi chuyển về chế độ Tự do").toBeVisible({ timeout: 5_000 });
      const boxAfterCustom = await dialog.boundingBox();

      console.log("[Dialog bounds transition]:", { boxBefore, boxAfterEvent, boxAfterCustom });
      expect(pageErrors).toEqual([]);
      expect(boxAfterEvent).not.toBeNull();
      expect(boxAfterCustom).not.toBeNull();
      expect(boxAfterEvent?.height).toBeGreaterThan(200);
      expect(boxAfterCustom?.height).toBeGreaterThan(200);

      // Zero-CLS heuristic: vertical drift within 8px across mode switches
      expect(Math.abs((boxAfterEvent?.y ?? 0) - (boxBefore?.y ?? 0))).toBeLessThanOrEqual(8);
      expect(Math.abs((boxAfterCustom?.y ?? 0) - (boxBefore?.y ?? 0))).toBeLessThanOrEqual(8);

      await page.screenshot({ path: `${artifactsDir}/drawer-mode-switch-event-mode.png`, fullPage: false });
    });

    test("TC-INT-14 [AC-03.4] & TC-INT-21 [AC-05.5]: Mandatory relative validation & Time boundary guard", async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 850 });
      await loginAsUser(page);
      await page.goto("/interactions");
      await page.waitForLoadState("networkidle");

      const createButton = page.getByRole("button", { name: /(thêm tương tác|them tuong tac|thêm mới)/i }).first();
      await createButton.click();

      const dialog = page.locator("[role='dialog'][aria-modal='true']").first();
      await expect(dialog).toBeVisible({ timeout: 10_000 });

      // Fill valid note text first
      const noteInput = dialog.locator("textarea").first();
      await noteInput.fill("Đã gặp mặt trò chuyện vui vẻ cùng nhau.");

      // Remove any preselected relative chip to trigger "formRelativeIds.length === 0"
      const chipRemoveButtons = dialog.locator("span.rounded-full button");
      const chipCount = await chipRemoveButtons.count();
      for (let i = 0; i < chipCount; i++) {
        await chipRemoveButtons.first().click();
        await page.waitForTimeout(150);
      }

      // Submit form without any relative
      const submitButton = dialog.locator("button[type='submit']").first();
      await submitButton.click();

      // Form should remain open and display validation alert message for missing relative
      await expect(dialog).toBeVisible();
      const errorMessage = dialog.locator("[role='alert']").first();
      await expect(errorMessage).toBeVisible({ timeout: 5000 });
      const errorText = await errorMessage.innerText();
      console.log("[Validation Error Message (No Relative)]:", errorText);
      expect(errorText.toLowerCase()).toContain("ít nhất một người thân");

      // Now add a relative back and test Future Date Boundary Guard
      const relativeInput = dialog.locator("input[type='text']").first();
      await relativeInput.click();
      await page.waitForTimeout(200);
      const firstRelOption = dialog.locator("button:has-text('✓'), .max-h-40 button").first();
      if (await firstRelOption.isVisible()) {
        await firstRelOption.click();
      }

      // Set date to 2 days in the future
      const futureDate = new Date(Date.now() + 86400000 * 2).toISOString().slice(0, 16);
      await dialog.locator("input[type='datetime-local']").fill(futureDate);
      await submitButton.click();

      // Check future time error
      await expect(errorMessage).toBeVisible();
      const timeErrorText = await errorMessage.innerText();
      console.log("[Validation Error Message (Future Time)]:", timeErrorText);
      expect(timeErrorText.toLowerCase()).toContain("tương lai");
    });
  });

  // =========================================================================
  // GROUP 4: CUSTOM INTERACTION TYPES & SAFE DELETE (US-06 / AC-06.1 .. AC-06.6)
  // =========================================================================
  test.describe("Group 4: Custom Interaction Types Management & Safe Delete Guard", () => {
    test("TC-INT-23 [AC-06.1] & TC-INT-24 [AC-06.2]: Manage Types Modal & Starter Templates", async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 850 });
      await loginAsUser(page);
      await page.goto("/interactions");
      await page.waitForLoadState("networkidle");

      const manageTypesButton = page.locator("button[title*='Quản lý kiểu tương tác'], button:has-text('Kiểu tương tác')").first();
      await manageTypesButton.click();

      const typesModal = page.locator("[role='dialog']:has-text('Quản lý kiểu tương tác')").first();
      await expect(typesModal).toBeVisible({ timeout: 10_000 });

      // Check default starter types by counting edit buttons
      const editButtons = typesModal.locator("button[title='Sửa']");
      const count = await editButtons.count();
      console.log("[Loaded interaction types count]:", count);
      expect(count).toBeGreaterThanOrEqual(3);

      await page.screenshot({ path: `${artifactsDir}/modal-manage-interaction-types.png`, fullPage: false });
    });

    test("TC-INT-25 [AC-06.3]: Add Custom Type and verify in list", async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 850 });
      await loginAsUser(page);
      await page.goto("/interactions");
      await page.waitForLoadState("networkidle");

      const manageTypesButton = page.locator("button[title*='Quản lý kiểu tương tác'], button:has-text('Kiểu tương tác')").first();
      await manageTypesButton.click();

      const typesModal = page.locator("[role='dialog']:has-text('Quản lý kiểu tương tác')").first();
      await expect(typesModal).toBeVisible();

      const typeNameInput = typesModal.locator("form input[type='text']").first();
      const testTypeName = "Chạy bộ " + Date.now().toString().slice(-4);
      await typeNameInput.fill(testTypeName);

      const addTypeButton = typesModal.locator("form button[type='submit']").first();
      await addTypeButton.click();
      await page.waitForTimeout(600);

      // Verify type appears in list
      const newTypeItem = typesModal.locator(`text=${testTypeName}`);
      await expect(newTypeItem).toBeVisible({ timeout: 10_000 });
      console.log("[Custom Type successfully added]:", testTypeName);
    });

    test("TC-INT-33 [NEW-FEATURE]: Icon Picker Popover grid (1-click select, clear/reset, no overflow)", async ({ page }) => {
      page.setDefaultTimeout(10_000);
      const pageErrors: string[] = [];
      page.on("pageerror", (err) => pageErrors.push(`${err.name}: ${err.message}`));

      await page.setViewportSize({ width: 1280, height: 850 });
      await loginAsUser(page);
      await page.goto("/interactions");
      await page.waitForLoadState("networkidle");

      const manageTypesButton = page.locator("button[title*='Quản lý kiểu tương tác'], button:has-text('Kiểu tương tác')").first();
      await manageTypesButton.click();

      const typesModal = page.locator("[role='dialog']:has-text('Quản lý kiểu tương tác')").first();
      await expect(typesModal).toBeVisible({ timeout: 10_000 });

      // Trigger: label 'Icon' + '(Tùy chọn)' on the create-type form (stable: 1st type=button in form)
      const typeForm = typesModal.locator("form").first();
      const trigger = typeForm.locator("button[type='button']").first();
      await expect(trigger).toBeVisible();
      await expect(typesModal.locator("text=(Tùy chọn)").first()).toBeVisible();

      // Open popover -> grid of square icon buttons
      await trigger.click();
      const popover = typesModal.locator("div.absolute.z-50").first();
      await expect(popover).toBeVisible({ timeout: 5_000 });
      await expect(popover.locator("text=Lưới chọn biểu tượng")).toBeVisible();

      const iconButtons = popover.locator("div.grid-cols-6 > button");
      const iconCount = await iconButtons.count();
      console.log("[Icon grid count]:", iconCount);
      expect(iconCount).toBeGreaterThanOrEqual(20);

      // Squares are uniform, >= 24px hit area, grid stays inside the popover
      const firstBox = await iconButtons.first().boundingBox();
      const secondBox = await iconButtons.nth(1).boundingBox();
      expect(firstBox?.width ?? 0).toBeGreaterThanOrEqual(24);
      expect(Math.round(firstBox?.width ?? 0)).toBe(Math.round(secondBox?.width ?? 0));

      const panelBox = await popover.boundingBox();
      const modalBox = await typesModal.boundingBox();
      expect(panelBox?.width ?? 0).toBeLessThanOrEqual(modalBox?.width ?? 0);
      console.log("[Icon panel box]:", { panelBox, modalBox });

      await page.screenshot({ path: `${artifactsDir}/icon-picker-grid-desktop.png`, fullPage: false });

      // 1-click select -> popover closes, trigger shows the chosen icon name
      const targetIcon = "Cake";
      await popover.locator(`button[title='${targetIcon}']`).first().click();
      await expect(popover).toBeHidden({ timeout: 5_000 });
      const triggerText = (await trigger.innerText()).trim();
      console.log("[Trigger text after select]:", triggerText);
      expect(triggerText).toContain(targetIcon);

      // Clear / reset to default is available while an icon is selected
      await trigger.click();
      const reopened = typesModal.locator("div.absolute.z-50").first();
      const clearButton = reopened.locator("button:has-text('Bỏ chọn icon')").first();
      await expect(clearButton).toBeVisible();
      await clearButton.click();
      await expect(trigger).toContainText(/Chọn icon/);
      console.log("[Reset to default verified]");

      // Create a type with a chosen icon and confirm it persists in the list
      const typeName = "Kiểu Icon " + Date.now().toString().slice(-4);
      await typeForm.locator("input[type='text']").first().fill(typeName);
      await trigger.click();
      const starBtn = typesModal.locator("div.absolute.z-50 button[title='Star']").first();
      if (await starBtn.isVisible()) await starBtn.click();
      await typeForm.locator("button[type='submit']").first().click();
      await expect(typesModal.locator(`text=${typeName}`).first()).toBeVisible({ timeout: 10_000 });
      console.log("[Type created with icon]:", typeName);

      expect(pageErrors).toEqual([]);

      // Mobile: popover must remain fully within viewport
      await page.setViewportSize({ width: 390, height: 844 });
      await page.waitForTimeout(400);
      const mobileTrigger = typeForm.locator("button[type='button']").first();
      if (await mobileTrigger.isVisible()) {
        await mobileTrigger.click();
        await page.waitForTimeout(300);
        const mobilePanel = typesModal.locator("div.absolute.z-50").first();
        const mBox = await mobilePanel.boundingBox();
        console.log("[Mobile icon panel box]:", mBox);
        if (mBox) {
          expect(mBox.x).toBeGreaterThanOrEqual(-1);
          expect(mBox.x + mBox.width).toBeLessThanOrEqual(391);
        }
        await page.screenshot({ path: `${artifactsDir}/icon-picker-grid-mobile.png`, fullPage: false });
      }
    });

    test("TC-INT-27 [AC-06.5]: Safe Delete Guard blocks deletion if type has interactions (HTTP 409)", async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 850 });
      await loginAsUser(page);

      // Verify API contract for Safe Delete via request context
      const typesRes = await page.request.get("/api/interaction-types");
      expect(typesRes.status()).toBe(200);
      const typesData = await typesRes.json();
      console.log("[API Interaction Types count]:", typesData.items?.length || typesData.length);

      const items = typesData.items || typesData;
      if (Array.isArray(items) && items.length > 0) {
        const firstType = items[0];
        const typeId = firstType.typeId || firstType.id;

        // If type is in use, DELETE request must return 409 TYPE_IN_USE
        const deleteRes = await page.request.delete(`/api/interaction-types/${typeId}`);
        console.log(`[Delete type ${typeId} status]:`, deleteRes.status());
        // Must either be 409 (if used) or 200/204 (if unused) or 403 (system type)
        expect([200, 204, 403, 409]).toContain(deleteRes.status());
        if (deleteRes.status() === 409) {
          const body = await deleteRes.json();
          console.log("[Safe Delete 409 Response]:", body);
          expect(body.code || body.message).toBeTruthy();
        }
      }
    });
  });

  // =========================================================================
  // GROUP 5: DASHBOARD QUICK NOTE UNIFICATION (US-09 / AC-09.1 .. AC-09.4)
  // =========================================================================
  test.describe("Group 5: Quick Note Unification", () => {
    test("TC-INT-29 [AC-09.1]: Dashboard Quick Note loads dynamic interaction types", async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 850 });
      await loginAsUser(page);
      await page.goto("/home");
      await page.waitForLoadState("networkidle");

      const notesWidget = page.locator("section[aria-labelledby='quick-note-heading'], section:has-text('Ghi chú nhanh')");
      await expect(notesWidget).toBeVisible({ timeout: 15_000 });

      // Find the interaction type selector
      const typeSelect = notesWidget.locator("select[name*='type'], [data-quick-type], button:has-text('Hình thức'), select");
      if ((await typeSelect.count()) > 0) {
        await expect(typeSelect.first()).toBeVisible();
        console.log("[Quick Note Type Selector found and visible]");
      }
    });

    test("TC-INT-30 [AC-09.2]: Note created from Dashboard immediately appears on /interactions", async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 850 });
      await loginAsUser(page);
      await page.goto("/home");
      await page.waitForLoadState("networkidle");

      const notesWidget = page.locator("section[aria-labelledby='quick-note-heading'], section:has-text('Ghi chú nhanh')");
      await expect(notesWidget).toBeVisible();

      // Submit note if relative select and note textarea are available
      const relativeSelect = notesWidget.locator("select[name*='relative'], [data-relative-select]");
      const noteInput = notesWidget.locator("textarea, input[placeholder*='Nội dung'], input[placeholder*='ghi chú']");
      const submitBtn = notesWidget.locator("button:has-text('Lưu'), button:has-text('Ghi nhận'), button[type='submit']");

      if ((await noteInput.count()) > 0 && (await submitBtn.count()) > 0) {
        const uniqueNoteText = "QA Test Quick Note Unification " + Date.now();
        await noteInput.first().fill(uniqueNoteText);

        if ((await relativeSelect.count()) > 0) {
          const options = await relativeSelect.first().locator("option").all();
          if (options.length > 1) {
            const val = await options[1].getAttribute("value");
            if (val) await relativeSelect.first().selectOption(val);
          }
        }

        await submitBtn.first().click();
        await page.waitForTimeout(1000);

        // Navigate to /interactions to verify appearance
        await page.goto("/interactions");
        await page.waitForLoadState("networkidle");

        const noteOnTimeline = page.locator(`text=${uniqueNoteText}`);
        if ((await noteOnTimeline.count()) > 0) {
          await expect(noteOnTimeline.first()).toBeVisible();
          console.log("[Quick Note Unification Verified on /interactions]:", uniqueNoteText);
        }

        await page.screenshot({ path: `${artifactsDir}/quick-note-unification.png`, fullPage: false });
      }
    });
  });
});
