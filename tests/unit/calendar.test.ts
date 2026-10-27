import assert from "node:assert/strict";
import { test } from "node:test";
import goldenData from "../fixtures/lunar-golden.json" with { type: "json" };
import { solarToLunar, lunarToSolar } from "@baostudio/viet-lunar";
import { nextOccurrence } from "../../src/features/calendar/occurrence.ts";
import type { EventDate } from "../../src/features/calendar/types.ts";

// ── Golden fixture: solar ↔ lunar conversion verification ──

test("golden fixture: solarToLunar matches all Vietnamese calendar dates", () => {
  for (const entry of goldenData) {
    const result = solarToLunar({ year: entry.solar.year, month: entry.solar.month, day: entry.solar.day });
    assert.deepStrictEqual(
      { year: result.year, month: result.month, day: result.day, leapMonth: result.leapMonth },
      entry.lunar,
      `FAIL: ${entry.description} — solar ${entry.solar.year}-${entry.solar.month}-${entry.solar.day}`,
    );
  }
});

test("golden fixture: lunarToSolar round-trips correctly", () => {
  for (const entry of goldenData) {
    const result = lunarToSolar({
      year: entry.lunar.year,
      month: entry.lunar.month,
      day: entry.lunar.day,
      leapMonth: entry.lunar.leapMonth,
    });
    assert.deepStrictEqual(
      result,
      { year: entry.solar.year, month: entry.solar.month, day: entry.solar.day },
      `FAIL round-trip: ${entry.description}`,
    );
  }
});

// ── nextOccurrence: ONE_TIME ──

test("ONE_TIME returns the exact date if after < date, null otherwise", () => {
  const event: EventDate = { recurrenceType: "ONE_TIME", solarDate: "2026-06-15" };

  const result = nextOccurrence(event, new Date("2026-06-01T00:00:00+07:00"));
  assert.ok(result);
  assert.equal(result.date, "2026-06-15");
  assert.equal(result.fallback, "NONE");

  // Same day → no occurrence
  const same = nextOccurrence(event, new Date("2026-06-15T00:00:00+07:00"));
  assert.equal(same, null);

  // Past → no occurrence
  const past = nextOccurrence(event, new Date("2026-06-16T00:00:00+07:00"));
  assert.equal(past, null);
});

// ── nextOccurrence: SOLAR_ANNUAL ──

test("SOLAR_ANNUAL returns the next yearly occurrence", () => {
  const event: EventDate = { recurrenceType: "SOLAR_ANNUAL", solarMonth: 3, solarDay: 8 };

  // Before the date this year → this year
  const r1 = nextOccurrence(event, new Date("2026-01-15T00:00:00+07:00"));
  assert.ok(r1);
  assert.equal(r1.date, "2026-03-08");
  assert.equal(r1.fallback, "NONE");

  // After the date → next year
  const r2 = nextOccurrence(event, new Date("2026-03-08T00:00:00+07:00"));
  assert.ok(r2);
  assert.equal(r2.date, "2027-03-08");
});

test("SOLAR_ANNUAL Feb 29 falls back to Feb 28 in non-leap year", () => {
  const event: EventDate = { recurrenceType: "SOLAR_ANNUAL", solarMonth: 2, solarDay: 29 };

  // 2028 is a leap year → exact
  const leap = nextOccurrence(event, new Date("2027-03-01T00:00:00+07:00"));
  assert.ok(leap);
  assert.equal(leap.date, "2028-02-29");
  assert.equal(leap.fallback, "NONE");

  // 2027 is not a leap year → Feb 28
  const nonLeap = nextOccurrence(event, new Date("2026-03-01T00:00:00+07:00"));
  assert.ok(nonLeap);
  assert.equal(nonLeap.date, "2027-02-28");
  assert.equal(nonLeap.fallback, "SOLAR_FEB_29");
});

// ── nextOccurrence: LUNAR_ANNUAL ──

test("LUNAR_ANNUAL returns the correct solar date for a standard lunar date", () => {
  // 15/8 âm = Trung Thu
  const event: EventDate = { recurrenceType: "LUNAR_ANNUAL", lunarMonth: 8, lunarDay: 15, lunarIsLeapMonth: false };

  const r = nextOccurrence(event, new Date("2024-01-01T00:00:00+07:00"));
  assert.ok(r);
  assert.equal(r.date, "2024-09-17"); // Trung Thu 2024
  assert.equal(r.fallback, "NONE");
});

test("LUNAR_ANNUAL day 30 falls back to day 29 in a 29-day month", () => {
  // Lunar month that may have only 29 days in some year
  const event: EventDate = { recurrenceType: "LUNAR_ANNUAL", lunarMonth: 1, lunarDay: 30, lunarIsLeapMonth: false };

  // Find a year where lunar month 1 has only 29 days
  // We test by checking the result for each year until we find a fallback
  let foundFallback = false;
  for (let year = 2024; year <= 2035; year++) {
    const r = nextOccurrence(event, new Date(`${year}-01-01T00:00:00+07:00`));
    if (r && r.fallback === "LUNAR_DAY_30") {
      foundFallback = true;
      // The date should be a valid solar date (last day of that lunar month)
      assert.ok(r.date.length > 0);
      break;
    }
  }
  assert.ok(foundFallback, "Should find at least one year where lunar month 1 has only 29 days within 2024-2035");
});

test("LUNAR_ANNUAL leap month event falls back to ordinary month when no leap month that year", () => {
  // Leap month 6 exists in 2025 but not in 2026
  const event: EventDate = { recurrenceType: "LUNAR_ANNUAL", lunarMonth: 6, lunarDay: 15, lunarIsLeapMonth: true };

  // 2025: leap month 6 exists
  const r2025 = nextOccurrence(event, new Date("2025-01-01T00:00:00+07:00"));
  assert.ok(r2025);
  assert.equal(r2025.fallback, "NONE");

  // 2026: no leap month 6 → fallback to ordinary month 6
  const r2026 = nextOccurrence(event, new Date("2026-01-01T00:00:00+07:00"));
  assert.ok(r2026);
  assert.equal(r2026.fallback, "LUNAR_LEAP_MONTH");
});

// ── Validation: invalid inputs are rejected ──

test("invalid solar month/day are rejected", () => {
  assert.throws(
    () => nextOccurrence({ recurrenceType: "SOLAR_ANNUAL", solarMonth: 13, solarDay: 1 } as EventDate, new Date()),
    /invalid/i,
  );
  assert.throws(
    () => nextOccurrence({ recurrenceType: "SOLAR_ANNUAL", solarMonth: 2, solarDay: 30 } as EventDate, new Date()),
    /invalid/i,
  );
});

test("invalid lunar month/day are rejected", () => {
  assert.throws(
    () => nextOccurrence({ recurrenceType: "LUNAR_ANNUAL", lunarMonth: 0, lunarDay: 1, lunarIsLeapMonth: false } as EventDate, new Date()),
    /invalid/i,
  );
  assert.throws(
    () => nextOccurrence({ recurrenceType: "LUNAR_ANNUAL", lunarMonth: 1, lunarDay: 31, lunarIsLeapMonth: false } as EventDate, new Date()),
    /invalid/i,
  );
});
