import assert from "node:assert/strict";
import { test } from "node:test";
import { validateRelativeInput } from "../../../src/features/relationships/repository.ts";
import type { RelativeInput } from "../../../src/features/relationships/types.ts";

// Pure contract regressions only: no DB, accounts, fixtures or runtime-acceptance claims.
const solar = (solarYear: number, solarMonth: number, solarDay: number): Partial<RelativeInput> => ({
  birthdayCalendar: "SOLAR", solarYear, solarMonth, solarDay,
  lunarDay: null, lunarMonth: null, lunarIsLeapMonth: null,
});
const cleared: Partial<RelativeInput> = {
  birthdayCalendar: null, solarYear: null, solarMonth: null, solarDay: null,
  lunarDay: null, lunarMonth: null, lunarIsLeapMonth: null,
};

test("DOB is optional on create; unrelated PATCH omits the whole birthday tuple", () => {
  assert.doesNotThrow(() => validateRelativeInput({ fullName: "Contract regression" }));
  assert.doesNotThrow(() => validateRelativeInput({ nickname: "Contract regression" }, true));
  assert.doesNotThrow(() => validateRelativeInput({}, true));
  assert.throws(() => validateRelativeInput({ fullName: "" }, true));
  assert.throws(() => validateRelativeInput({ relationshipGroup: "" }, true));
});

test("explicit full-null tuple clears DOB on create and PATCH", () => {
  assert.doesNotThrow(() => validateRelativeInput({ fullName: "Contract regression", ...cleared }));
  assert.doesNotThrow(() => validateRelativeInput(cleared, true));
});

test("all seven keys are required when any birthday field is supplied", () => {
  for (const key of Object.keys(cleared) as (keyof typeof cleared)[]) {
    const partial = { ...solar(1996, 2, 29) };
    delete partial[key];
    assert.throws(() => validateRelativeInput(partial, true), /đầy đủ/);
    const partialClear = { ...cleared };
    delete partialClear[key];
    assert.throws(() => validateRelativeInput(partialClear, true), /đầy đủ/);
  }
  assert.throws(() => validateRelativeInput({ solarYear: 1996 }, true));
  assert.throws(() => validateRelativeInput({ birthdayCalendar: "SOLAR", solarMonth: 2, solarDay: 29 }, true));
});

test("Gregorian validation supports true leap years and years below 1900 without imposing age", () => {
  for (const [year, month, day] of [[1996, 2, 29], [2000, 2, 29], [1, 1, 1], [99, 12, 31]]) {
    assert.doesNotThrow(() => validateRelativeInput(solar(year, month, day), true));
  }
  for (const [year, month, day] of [[1900, 2, 29], [2025, 2, 29], [2000, 4, 31], [2000, 6, 31]]) {
    assert.throws(() => validateRelativeInput(solar(year, month, day), true), /không tồn tại/);
  }
});

test("year/month/day must be JSON integers, never coerced or clamped", () => {
  for (const [key, values] of Object.entries({
    solarYear: [null, undefined, "1996", 0, -1, 10000, 1996.5, NaN, Infinity],
    solarMonth: [null, undefined, "2", 0, 13, 2.5, NaN, Infinity],
    solarDay: [null, undefined, "29", 0, 32, 29.5, NaN, Infinity],
  })) {
    for (const value of values) {
      const input = { ...solar(1996, 2, 29), [key]: value } as Partial<RelativeInput>;
      assert.throws(() => validateRelativeInput(input, true));
    }
  }
});

test("new lunar or mixed tuples are rejected rather than converted", () => {
  assert.throws(() => validateRelativeInput({ ...cleared, birthdayCalendar: "LUNAR", lunarDay: 1, lunarMonth: 1, lunarIsLeapMonth: false }, true));
  assert.throws(() => validateRelativeInput({ ...solar(1996, 2, 29), lunarDay: 1 }, true));
  assert.throws(() => validateRelativeInput({ ...solar(1996, 2, 29), lunarIsLeapMonth: false }, true));
});

test("today is allowed and tomorrow is rejected using the real Vietnam date", () => {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "numeric", day: "numeric",
  }).formatToParts(new Date()).map(part => [part.type, Number(part.value)]));
  assert.doesNotThrow(() => validateRelativeInput(solar(parts.year, parts.month, parts.day), true));
  const tomorrow = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + 1));
  assert.throws(() => validateRelativeInput(solar(tomorrow.getUTCFullYear(), tomorrow.getUTCMonth() + 1, tomorrow.getUTCDate()), true), /tương lai/);
  assert.throws(() => validateRelativeInput(solar(9999, 1, 1), true), /tương lai/);
});
