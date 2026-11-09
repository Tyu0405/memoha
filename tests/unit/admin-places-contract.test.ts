import { test, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  VALID_PLACE_CATEGORIES,
  VALID_PRICE_BANDS,
  PlaceCategory,
  PlacePriceBand,
} from "../../src/features/places/types.ts";
import {
  formatRowVersion,
  parseRowVersion,
  PlaceImageError,
} from "../../src/features/places/image.ts";
import {
  mapPublicPlace,
  validatePlaceCategory,
  validatePlacePriceBand,
  validatePlaceAvgPrice,
  PlaceServiceError,
} from "../../src/features/places/service.ts";

describe("NHA-110 Places Contract & Schema Validation (V033 Alignment)", () => {
  it("exports VALID_PLACE_CATEGORIES matching V033 CHECK constraint strictly", () => {
    assert.ok(Array.isArray(VALID_PLACE_CATEGORIES), "VALID_PLACE_CATEGORIES must be an array");
    const expected = ["RESTAURANT", "CAFE", "ROOFTOP", "WORKSHOP", "EXPERIENCE"];
    assert.deepEqual([...VALID_PLACE_CATEGORIES], expected);
  });

  it("exports VALID_PRICE_BANDS matching V033 CHECK constraint strictly", () => {
    assert.ok(Array.isArray(VALID_PRICE_BANDS), "VALID_PRICE_BANDS must be an array");
    const expected = ["UNDER_300K", "FROM_300K_TO_1M", "OVER_1M", "FLEXIBLE"];
    assert.deepEqual([...VALID_PRICE_BANDS], expected);
  });

  it("admin places page.tsx uses aligned CATEGORIES and PRICE_BANDS matching V033", () => {
    const pageSrc = fs.readFileSync(
      path.resolve(process.cwd(), "/srv/memoha-staging/src/app/(admin)/admin/places/page.tsx"),
      "utf-8"
    );

    // Forbidden obsolete enums that caused DB check constraint crashes
    assert.ok(!pageSrc.includes('value: "DINING"'), "page.tsx must not contain obsolete DINING category");
    assert.ok(!pageSrc.includes('value: "STROLL"'), "page.tsx must not contain obsolete STROLL category");
    assert.ok(!pageSrc.includes('value: "BUDGET"'), "page.tsx must not contain obsolete BUDGET priceBand");
    assert.ok(!pageSrc.includes('value: "MODERATE"'), "page.tsx must not contain obsolete MODERATE priceBand");
    assert.ok(!pageSrc.includes('value: "PREMIUM"'), "page.tsx must not contain obsolete PREMIUM priceBand");
    assert.ok(!pageSrc.includes('value: "LUXURY"'), "page.tsx must not contain obsolete LUXURY priceBand");

    // Must contain V033 compliant enums
    assert.ok(pageSrc.includes("RESTAURANT"), "page.tsx must contain RESTAURANT category");
    assert.ok(pageSrc.includes("UNDER_300K"), "page.tsx must contain UNDER_300K priceBand");
    assert.ok(pageSrc.includes("FROM_300K_TO_1M"), "page.tsx must contain FROM_300K_TO_1M priceBand");
    assert.ok(pageSrc.includes("OVER_1M"), "page.tsx must contain OVER_1M priceBand");
    assert.ok(pageSrc.includes("FLEXIBLE"), "page.tsx must contain FLEXIBLE priceBand");
  });

  it("admin places page.tsx preserves and allows editing bookingUrl with an explicit form field", () => {
    const pageSrc = fs.readFileSync(
      path.resolve(process.cwd(), "/srv/memoha-staging/src/app/(admin)/admin/places/page.tsx"),
      "utf-8"
    );

    // Form must have input for bookingUrl
    assert.ok(
      pageSrc.includes("formData.bookingUrl") && pageSrc.includes("Link đặt chỗ"),
      "page.tsx must provide an explicit form input for bookingUrl (Link đặt chỗ)"
    );

    // Edit population must read canonical bookingUrl or affiliateBookingUrl
    assert.ok(
      pageSrc.includes("place.bookingUrl"),
      "page.tsx edit handler must read canonical place.bookingUrl"
    );
  });

  it("mapPublicPlace maps canonical version and alias rowVersionHex correctly", () => {
    const rawRow = {
      place_id: "e6f47702-861c-43f1-b922-68a8bb28ca75",
      title: "Hồ Tây Sunset Bar",
      category: "ROOFTOP",
      city: "Hà Nội",
      district: "Tây Hồ",
      address: "1 Đường Thanh Niên",
      price_band: "FROM_300K_TO_1M",
      avg_price_vnd: 450000,
      price_note: null,
      vibe_tags: '["romantic","chill"]',
      taboo_tags: "[]",
      summary: "Quán bar ngắm hoàng hôn",
      story_markdown: null,
      dishes_to_try: "Cocktail Sunset",
      image_url: "https://example.com/bar.jpg",
      map_url: "https://maps.google.com/?q=bar",
      affiliate_booking_url: "https://booking.com/hotay",
      author_display_name: "Memoha Team",
      is_featured: 1,
      is_active: 0,
      updated_at: new Date("2026-11-08T12:00:00Z"),
      row_version: Buffer.from("0000000000000100", "hex"),
    };

    const mapped = mapPublicPlace(rawRow);
    assert.equal(mapped.version, "0x0000000000000100");
    assert.equal(mapped.rowVersionHex, "0x0000000000000100");
    assert.equal(mapped.bookingUrl, "https://booking.com/hotay");
    assert.equal(mapped.affiliateBookingUrl, "https://booking.com/hotay");
    assert.equal(mapped.isActive, false, "isActive must be false when is_active is 0 (no fallback to true)");
    assert.equal(mapped.isFeatured, true);
    assert.equal(mapped.category, "ROOFTOP");
    assert.equal(mapped.priceBand, "FROM_300K_TO_1M");
  });

  it("mapPublicPlace respects is_active = 1 without masking", () => {
    const rawRow = {
      place_id: "e6f47702-861c-43f1-b922-68a8bb28ca75",
      title: "Active Place",
      category: "CAFE",
      city: "Hà Nội",
      price_band: "UNDER_300K",
      is_featured: 0,
      is_active: 1,
      row_version: Buffer.from("0000000000000200", "hex"),
    };

    const mapped = mapPublicPlace(rawRow);
    assert.equal(mapped.isActive, true);
    assert.equal(mapped.bookingUrl, null);
    assert.equal(mapped.affiliateBookingUrl, null);
  });

  it("validates allowed categories and rejects invalid categories with 400", () => {
    assert.equal(validatePlaceCategory("RESTAURANT"), "RESTAURANT");
    assert.equal(validatePlaceCategory("CAFE"), "CAFE");
    assert.equal(validatePlaceCategory("ROOFTOP"), "ROOFTOP");
    assert.equal(validatePlaceCategory("WORKSHOP"), "WORKSHOP");
    assert.equal(validatePlaceCategory("EXPERIENCE"), "EXPERIENCE");

    // Invalid category checks
    for (const badCat of ["DINING", "STROLL", "ENTERTAINMENT", "OTHER", "", null, undefined, "INVALID"]) {
      assert.throws(
        () => validatePlaceCategory(badCat),
        (err: any) => err instanceof PlaceServiceError && err.code === "INVALID_CATEGORY" && err.status === 400
      );
    }
  });

  it("validates allowed price bands and rejects invalid bands with 400", () => {
    assert.equal(validatePlacePriceBand("UNDER_300K"), "UNDER_300K");
    assert.equal(validatePlacePriceBand("FROM_300K_TO_1M"), "FROM_300K_TO_1M");
    assert.equal(validatePlacePriceBand("OVER_1M"), "OVER_1M");
    assert.equal(validatePlacePriceBand("FLEXIBLE"), "FLEXIBLE");
    assert.equal(validatePlacePriceBand(undefined), "FLEXIBLE");

    // Invalid price band checks
    for (const badBand of ["BUDGET", "MODERATE", "PREMIUM", "LUXURY", "UNKNOWN"]) {
      assert.throws(
        () => validatePlacePriceBand(badBand),
        (err: any) => err instanceof PlaceServiceError && err.code === "INVALID_PRICE_BAND" && err.status === 400
      );
    }
  });

  it("validates average price VND bounds (0 - 1,000,000,000)", () => {
    assert.equal(validatePlaceAvgPrice(0), 0);
    assert.equal(validatePlaceAvgPrice(500000), 500000);
    assert.equal(validatePlaceAvgPrice(1000000000), 1000000000);
    assert.equal(validatePlaceAvgPrice(null), null);
    assert.equal(validatePlaceAvgPrice(undefined), null);

    // Negative or exceeds 1 billion VND
    assert.throws(
      () => validatePlaceAvgPrice(-1),
      (err: any) => err instanceof PlaceServiceError && err.code === "INVALID_AVG_PRICE" && err.status === 400
    );
    assert.throws(
      () => validatePlaceAvgPrice(1000000001),
      (err: any) => err instanceof PlaceServiceError && err.code === "INVALID_AVG_PRICE" && err.status === 400
    );
  });

  it("PlaceImageError from malformed If-Match produces status 400 instead of 500", () => {
    assert.throws(
      () => parseRowVersion("invalid-hex-version"),
      (err: any) => {
        return err instanceof PlaceImageError && err.status === 400 && err.code === "INVALID_VERSION";
      }
    );
  });
});
