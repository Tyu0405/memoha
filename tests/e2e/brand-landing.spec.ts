import { expect, test } from "@playwright/test";

test.describe("Brand Landing Page (NHA-111 / BRAND-LP-02)", () => {
  test("loads landing page with exact BA copy and brand identity", async ({ page }) => {
    await page.goto("/");

    // 1. Brand Mark in header
    const brandLogo = page.locator("header img[alt='Memoha'], header img[alt='']").first();
    await expect(brandLogo).toBeVisible();
    await expect(brandLogo).toHaveAttribute("src", "/memoha.png");
    await expect(page.locator("header")).toContainText("memoha");

    // 2. Exact Hero H1 and description
    const h1 = page.locator("h1");
    await expect(h1).toHaveText("Nhớ điều nhỏ. Giữ gần người thương.");
    await expect(page.locator("section").first()).toContainText(
      "Lưu thông tin người bạn quan tâm, ghi lại tương tác và tìm gợi ý địa điểm, quà tặng."
    );

    // 3. CTA links
    const startCta = page.locator("a[href='/signup']:has-text('Bắt đầu')").first();
    const loginCta = page.locator("a[href='/login']:has-text('Đăng nhập')").first();
    await expect(startCta).toBeVisible();
    await expect(loginCta).toBeVisible();

    // 4. Exactly 3 pillars with exact anchors and BA copy
    const pillar1 = page.locator("#thong-tin");
    await expect(pillar1).toBeVisible();
    await expect(pillar1.locator("h2")).toHaveText("1. Lưu thông tin");
    await expect(pillar1).toContainText(
      "Ghi lại ngày sinh, sở thích và điều cần lưu ý của người bạn quan tâm."
    );

    const pillar2 = page.locator("#nhat-ky");
    await expect(pillar2).toBeVisible();
    await expect(pillar2.locator("h2")).toHaveText("2. Nhật ký tương tác");
    await expect(pillar2).toContainText(
      "Lưu những cuộc trò chuyện và lần quan tâm để dễ nhìn lại."
    );

    const pillar3 = page.locator("#goi-y");
    await expect(pillar3).toBeVisible();
    await expect(pillar3.locator("h2")).toHaveText("3. Gợi ý địa điểm và quà tặng");
    await expect(pillar3).toContainText(
      "Khám phá gợi ý địa điểm hẹn hò và quà tặng theo thông tin bạn chọn."
    );

    // 5. Pillar 3 tabs interactivity
    const placesTab = pillar3.locator("button:has-text('Địa điểm hẹn hò')");
    const giftsTab = pillar3.locator("button:has-text('Gợi ý quà tặng')");
    await expect(placesTab).toBeVisible();
    await expect(giftsTab).toBeVisible();

    // Click gifts tab
    await giftsTab.click();
    await expect(pillar3).toContainText("Hộp trà hoa cúc hữu cơ");
    await expect(pillar3).toContainText("Có liên kết tiếp thị (Affiliate)");

    // 6. Footer disclosure & legal links
    const footer = page.locator("footer");
    await expect(footer).toBeVisible();
    await expect(footer).toContainText(
      "Một số gợi ý quà tặng có liên kết tiếp thị (Affiliate). Memoha có thể nhận hoa hồng khi bạn mua qua liên kết."
    );
    await expect(footer).toContainText("16 tuổi trở lên");
    await expect(footer.locator("a[href='/privacy']")).toBeVisible();
    await expect(footer.locator("a[href='/terms']")).toBeVisible();

    // 7. No prohibited claims or dead links
    const bodyText = await page.textContent("body");
    expect(bodyText).not.toContain("starry-night");
    expect(bodyText).not.toContain("Golden Sun");
    expect(bodyText).not.toContain("Nebula Purple");
    expect(bodyText).not.toContain("Amber Glow");
    expect(bodyText).not.toContain("Emerald Aurora");
    expect(bodyText).not.toContain("6 Tính năng");
    expect(bodyText).not.toContain("Opt-in 100%");
  });

  test("renders correctly on mobile without horizontal scroll", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto("/");

    // Verify header and hero are visible
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.locator("a[href='/signup']:has-text('Bắt đầu')").first()).toBeVisible();

    // Check no horizontal scrollbar
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    const clientWidth = await page.evaluate(() => document.documentElement.clientWidth);
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
  });
});
