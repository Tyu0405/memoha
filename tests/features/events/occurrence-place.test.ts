import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildScopedEventPlaceToken,
  parseScopedEventPlaceToken,
  toHex16,
  validateOccurrenceMembership,
  assertOccurrenceMembership,
} from "../../../src/features/events/occurrence-place.ts";
import type { EventDate } from "../../../src/features/calendar/types.ts";

describe("occurrence-place token & membership unit tests", () => {
  it("toHex16 formats buffers, strings with 0x, and nulls properly", () => {
    assert.equal(toHex16(null), "0000000000000000");
    assert.equal(toHex16(undefined), "0000000000000000");
    assert.equal(toHex16("0x0000000000000001"), "0000000000000001");
    assert.equal(toHex16("0XABC"), "0000000000000abc");
    const buf = Buffer.from([0, 0, 0, 0, 0, 0, 0, 42]);
    assert.equal(toHex16(buf), "000000000000002a");
  });

  it("buildScopedEventPlaceToken produces ep1-<YYYYMMDD>-<parent16hex>-<override16hex>", () => {
    const parentBuf = Buffer.from([0, 0, 0, 0, 0, 0, 0, 1]);
    const overrideBuf = Buffer.from([0, 0, 0, 0, 0, 0, 0, 3]);

    // Without override
    const token1 = buildScopedEventPlaceToken("2026-11-10", parentBuf, null);
    assert.equal(token1, "ep1-20261110-0000000000000001-0000000000000000");

    // With override
    const token2 = buildScopedEventPlaceToken("2026-11-10", parentBuf, overrideBuf);
    assert.equal(token2, "ep1-20261110-0000000000000001-0000000000000003");
  });

  it("parseScopedEventPlaceToken parses valid token and rejects invalid tokens", () => {
    const parsed = parseScopedEventPlaceToken("ep1-20261110-0000000000000001-0000000000000003");
    assert.deepEqual(parsed, {
      dateStr: "2026-11-10",
      parentHex: "0000000000000001",
      overrideHex: "0000000000000003",
    });

    assert.throws(
      () => parseScopedEventPlaceToken("ep2-20261110-0000000000000001-0000000000000003"),
      (err: any) => err.code === "INVALID_REQUEST"
    );
    assert.throws(
      () => parseScopedEventPlaceToken("invalid-token"),
      (err: any) => err.code === "INVALID_REQUEST"
    );
  });

  it("validates ONE_TIME occurrence membership strictly", () => {
    const eventDate: EventDate = { recurrenceType: "ONE_TIME", solarDate: "2026-11-10" };

    assert.equal(validateOccurrenceMembership(eventDate, "2026-11-10"), true);
    assert.equal(validateOccurrenceMembership(eventDate, "2026-11-11"), false);
    assert.equal(validateOccurrenceMembership(eventDate, "2025-11-10"), false);
    assert.equal(validateOccurrenceMembership(eventDate, "invalid-date"), false);

    assert.doesNotThrow(() => assertOccurrenceMembership(eventDate, "2026-11-10"));
    assert.throws(
      () => assertOccurrenceMembership(eventDate, "2026-11-11"),
      (err: any) => err.code === "INVALID_OCCURRENCE"
    );
  });

  it("validates SOLAR_ANNUAL occurrence membership across years and leap year fallback", () => {
    // Normal solar annual (November 10)
    const annualDate: EventDate = { recurrenceType: "SOLAR_ANNUAL", solarMonth: 11, solarDay: 10 };
    assert.equal(validateOccurrenceMembership(annualDate, "2024-11-10"), true);
    assert.equal(validateOccurrenceMembership(annualDate, "2025-11-10"), true);
    assert.equal(validateOccurrenceMembership(annualDate, "2026-11-10"), true);
    assert.equal(validateOccurrenceMembership(annualDate, "2026-11-11"), false);
    assert.equal(validateOccurrenceMembership(annualDate, "2026-10-10"), false);

    // Leap day solar annual (February 29)
    const leapAnnual: EventDate = { recurrenceType: "SOLAR_ANNUAL", solarMonth: 2, solarDay: 29 };
    // 2024 is leap year: Feb 29 matches
    assert.equal(validateOccurrenceMembership(leapAnnual, "2024-02-29"), true);
    assert.equal(validateOccurrenceMembership(leapAnnual, "2024-02-28"), false);

    // 2025 and 2026 are non-leap years: fallback to Feb 28
    assert.equal(validateOccurrenceMembership(leapAnnual, "2025-02-28"), true);
    assert.equal(validateOccurrenceMembership(leapAnnual, "2025-02-29"), false);
    assert.equal(validateOccurrenceMembership(leapAnnual, "2026-02-28"), true);
    assert.equal(validateOccurrenceMembership(leapAnnual, "2026-02-29"), false);
  });

  it("validates LUNAR_ANNUAL occurrence membership", () => {
    // Tet Nguyen Dan: Lunar 1st month, 1st day
    // In 2025: 2025-01-29
    // In 2026: 2026-02-17
    const tet: EventDate = {
      recurrenceType: "LUNAR_ANNUAL",
      lunarMonth: 1,
      lunarDay: 1,
      lunarIsLeapMonth: false,
    };

    assert.equal(validateOccurrenceMembership(tet, "2025-01-29"), true);
    assert.equal(validateOccurrenceMembership(tet, "2026-02-17"), true);
    assert.equal(validateOccurrenceMembership(tet, "2026-01-01"), false);
    assert.equal(validateOccurrenceMembership(tet, "2026-02-18"), false);
  });
});
