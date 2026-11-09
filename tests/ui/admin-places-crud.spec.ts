import { expect, test } from "@playwright/test";

const ADMIN_SESSION_COOKIE = process.env.E2E_ADMIN_SESSION_COOKIE;
const BASE_URL = process.env.PERF_BASE_URL || process.env.BASE_URL || "http://127.0.0.1:3001";

test.describe("NHA-110 Admin Places Management & CRUD Lifecycle", () => {
  test.beforeEach(async ({ context }) => {
    test.skip(
      !ADMIN_SESSION_COOKIE,
      "Requires E2E_ADMIN_SESSION_COOKIE environment variable to run authenticated browser tests against live server"
    );

    const parsedUrl = new URL(BASE_URL);
    await context.addCookies([
      {
        name: "better-auth.session_token",
        value: ADMIN_SESSION_COOKIE!,
        domain: parsedUrl.hostname,
        path: "/",
        httpOnly: true,
        sameSite: "Lax",
      },
    ]);
  });

  test("AC-01: Admin Places UI renders V033 categories, price bands, and booking URL field in modal", async ({
    page,
  }) => {
    await page.goto(`${BASE_URL}/admin/places`, { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/admin\/places/);

    // Verify filter dropdown contains V033 categories and no obsolete enums
    const categorySelect = page.locator('select[aria-label="Lọc theo thể loại"]');
    await expect(categorySelect).toBeVisible();

    const categoryOptions = await categorySelect.locator("option").allTextContents();
    const joinedCategories = categoryOptions.join(" ");

    expect(joinedCategories).toContain("Nhà hàng & Ăn uống");
    expect(joinedCategories).toContain("Cà phê & Trà hoa");
    expect(joinedCategories).toContain("Rooftop & Bar ngắm cảnh");
    expect(joinedCategories).toContain("Workshop & Trải nghiệm thủ công");
    expect(joinedCategories).toContain("Hoạt động & Trải nghiệm giải trí");

    // Must NOT contain obsolete DINING or STROLL
    expect(joinedCategories).not.toContain("Ăn tối & Nhà hàng");
    expect(joinedCategories).not.toContain("Đi dạo & Ngắm cảnh");

    // Open Add Modal
    const addBtn = page.getByRole("button", { name: /Thêm địa điểm chuẩn/i });
    await addBtn.click();

    // Verify modal is visible
    const modalHeading = page.getByRole("heading", { name: "Thêm địa điểm chuẩn" });
    await expect(modalHeading).toBeVisible();

    // Verify explicit Booking URL input exists
    const bookingInput = page.locator('input[placeholder*="booking.example.com"]');
    await expect(bookingInput).toBeVisible();

    // Close modal
    await page.getByRole("button", { name: "Hủy" }).click();
    await expect(modalHeading).not.toBeVisible();
  });

  test("AC-02: API validation returns 400 for invalid enums and malformed version, 428 for missing If-Match (0 error 500)", async ({
    page,
  }) => {
    // 1. POST with obsolete/invalid category
    const resBadCat = await page.request.post(`${BASE_URL}/api/admin/places`, {
      data: {
        title: "Quán Ăn Thử Nghiệm",
        category: "DINING",
        city: "Hà Nội",
      },
    });
    expect(resBadCat.status()).toBe(400);
    const bodyBadCat = await resBadCat.json();
    expect(bodyBadCat.error?.code).toBe("INVALID_CATEGORY");

    // 2. POST with obsolete/invalid price band
    const resBadPrice = await page.request.post(`${BASE_URL}/api/admin/places`, {
      data: {
        title: "Quán Cà Phê Mới",
        category: "CAFE",
        city: "Hà Nội",
        priceBand: "BUDGET",
      },
    });
    expect(resBadPrice.status()).toBe(400);
    const bodyBadPrice = await resBadPrice.json();
    expect(bodyBadPrice.error?.code).toBe("INVALID_PRICE_BAND");

    // 3. PATCH without If-Match header -> 428
    const resNoIfMatch = await page.request.patch(`${BASE_URL}/api/admin/places`, {
      data: {
        action: "UPDATE_CATALOG",
        placeId: "00000000-0000-0000-0000-000000000000",
        changes: { title: "Cập nhật" },
      },
    });
    expect(resNoIfMatch.status()).toBe(428);
    const bodyNoIfMatch = await resNoIfMatch.json();
    expect(bodyNoIfMatch.error?.code).toBe("PRECONDITION_REQUIRED");

    // 4. PATCH with malformed If-Match header -> 400 (not 500)
    const resBadIfMatch = await page.request.patch(`${BASE_URL}/api/admin/places`, {
      headers: { "If-Match": '"invalid-version-hex"' },
      data: {
        action: "UPDATE_CATALOG",
        placeId: "00000000-0000-0000-0000-000000000000",
        changes: { title: "Cập nhật" },
      },
    });
    expect(resBadIfMatch.status()).toBe(400);
    const bodyBadIfMatch = await resBadIfMatch.json();
    expect(bodyBadIfMatch.error?.code).toBe("INVALID_VERSION");
  });

  test("AC-03: Full CRUD lifecycle with bookingUrl roundtrip, active/inactive badge toggling, and fixture cleanup", async ({
    page,
  }) => {
    const fixtureTimestamp = Date.now();
    const fixtureTitle = `QA Place Fixture ${fixtureTimestamp}`;
    const initialBookingUrl = `https://booking.example.com/qa-init-${fixtureTimestamp}`;
    const updatedBookingUrl = `https://booking.example.com/qa-updated-${fixtureTimestamp}`;

    // 1. Create fixture via POST
    const createRes = await page.request.post(`${BASE_URL}/api/admin/places`, {
      data: {
        title: fixtureTitle,
        category: "ROOFTOP",
        city: "Hà Nội",
        district: "Tây Hồ",
        address: "10 Phố Từ Hoa",
        priceBand: "FROM_300K_TO_1M",
        avgPriceVnd: 400000,
        bookingUrl: initialBookingUrl,
        isActive: true,
        isFeatured: false,
        summary: "Địa điểm rooftop thử nghiệm tự động",
      },
    });
    expect(createRes.status()).toBe(201);
    const createData = await createRes.json();
    const created = createData.item;

    expect(created.placeId).toBeTruthy();
    expect(created.version).toMatch(/^0x[0-9A-F]{16}$/);
    expect(created.bookingUrl).toBe(initialBookingUrl);
    expect(created.isActive).toBe(true);

    const initialVersion = created.version;

    try {
      // 2. Verify fixture displayed in UI with "Hoạt động" badge
      await page.goto(`${BASE_URL}/admin/places`, { waitUntil: "networkidle" });
      const rowLocator = page.locator("tr", { hasText: fixtureTitle });
      await expect(rowLocator).toBeVisible();
      await expect(rowLocator).toContainText("Hoạt động");
      await expect(rowLocator).toContainText("Rooftop & Bar ngắm cảnh");

      // 3. Update fixture via PATCH (deactivate & update bookingUrl)
      const patchRes = await page.request.patch(`${BASE_URL}/api/admin/places`, {
        headers: { "If-Match": `"${initialVersion}"` },
        data: {
          action: "UPDATE_CATALOG",
          placeId: created.placeId,
          changes: {
            isActive: false,
            bookingUrl: updatedBookingUrl,
          },
        },
      });
      expect(patchRes.status()).toBe(200);
      const patchData = await patchRes.json();
      const updated = patchData.item;
      const newVersion = patchData.version;

      expect(updated.isActive).toBe(false);
      expect(updated.bookingUrl).toBe(updatedBookingUrl);
      expect(newVersion).not.toBe(initialVersion);

      // 4. Verify UI reflects "Tạm ẩn" badge after update
      await page.reload({ waitUntil: "networkidle" });
      const updatedRowLocator = page.locator("tr", { hasText: fixtureTitle });
      await expect(updatedRowLocator).toBeVisible();
      await expect(updatedRowLocator).toContainText("Tạm ẩn");

      // 5. Test stale version concurrency protection (412 Precondition Failed)
      const staleRes = await page.request.patch(`${BASE_URL}/api/admin/places`, {
        headers: { "If-Match": `"${initialVersion}"` },
        data: {
          action: "UPDATE_CATALOG",
          placeId: created.placeId,
          changes: { title: "Stale attempt" },
        },
      });
      expect(staleRes.status()).toBe(412);
      const staleBody = await staleRes.json();
      expect(staleBody.error?.code).toBe("CONCURRENCY_CONFLICT");

      // 6. Delete test fixture via DELETE with current version
      const delRes = await page.request.delete(`${BASE_URL}/api/admin/places?id=${created.placeId}`, {
        headers: { "If-Match": `"${newVersion}"` },
      });
      expect(delRes.status()).toBe(204);

      // 7. Verify deletion in catalog list
      const verifyListRes = await page.request.get(`${BASE_URL}/api/admin/places`);
      const verifyListData = await verifyListRes.json();
      const exists = (verifyListData.items || []).some((p: any) => p.placeId === created.placeId);
      expect(exists).toBe(false);
    } catch (err) {
      // Cleanup fallback in case of test assertion failure
      try {
        await page.request.delete(`${BASE_URL}/api/admin/places?id=${created.placeId}`);
      } catch {}
      throw err;
    }
  });
});
