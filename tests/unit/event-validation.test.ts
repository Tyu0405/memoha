import assert from "node:assert/strict";
import { test } from "node:test";
import { validateEventInput } from "../../src/features/events/validation.ts";
import type { EventInput } from "../../src/features/events/types.ts";

function baseInput(overrides: Partial<EventInput> = {}): EventInput {
  return {
    title: "Sinh nhật mẹ",
    eventType: "BIRTHDAY",
    date: { recurrenceType: "SOLAR_ANNUAL", solarMonth: 3, solarDay: 8 },
    ...overrides,
  };
}

test("valid solar annual, lunar annual and one-time dates pass validation", () => {
  assert.equal(validateEventInput(baseInput()), null);
  assert.equal(
    validateEventInput(
      baseInput({ date: { recurrenceType: "LUNAR_ANNUAL", lunarMonth: 7, lunarDay: 15, lunarIsLeapMonth: false } }),
    ),
    null,
  );
  assert.equal(
    validateEventInput(baseInput({ date: { recurrenceType: "LUNAR_ANNUAL", lunarMonth: 7, lunarDay: 15, lunarIsLeapMonth: true } })),
    null,
  );
  assert.equal(
    validateEventInput(baseInput({ date: { recurrenceType: "ONE_TIME", solarDate: "2026-11-12" } })),
    null,
  );
  assert.equal(
    validateEventInput(baseInput({ date: { recurrenceType: "SOLAR_ANNUAL", solarMonth: 2, solarDay: 29 } })),
    null,
  );
  assert.equal(
    validateEventInput(baseInput({ date: { recurrenceType: "LUNAR_ANNUAL", lunarMonth: 3, lunarDay: 30, lunarIsLeapMonth: false } })),
    null,
  );
});

test("out-of-range solar recurrence fields are rejected", () => {
  assert.ok(validateEventInput(baseInput({ date: { recurrenceType: "SOLAR_ANNUAL", solarMonth: 13, solarDay: 8 } })));
  assert.ok(validateEventInput(baseInput({ date: { recurrenceType: "SOLAR_ANNUAL", solarMonth: 0, solarDay: 8 } })));
  assert.ok(validateEventInput(baseInput({ date: { recurrenceType: "SOLAR_ANNUAL", solarMonth: 2, solarDay: 30 } })));
  assert.ok(validateEventInput(baseInput({ date: { recurrenceType: "SOLAR_ANNUAL", solarMonth: 4, solarDay: 31 } })));
});

test("out-of-range lunar recurrence fields are rejected", () => {
  assert.ok(
    validateEventInput(
      baseInput({ date: { recurrenceType: "LUNAR_ANNUAL", lunarMonth: 13, lunarDay: 15, lunarIsLeapMonth: false } }),
    ),
  );
  assert.ok(
    validateEventInput(
      baseInput({ date: { recurrenceType: "LUNAR_ANNUAL", lunarMonth: 7, lunarDay: 31, lunarIsLeapMonth: false } }),
    ),
  );
  assert.ok(
    validateEventInput(
      baseInput({ date: { recurrenceType: "LUNAR_ANNUAL", lunarMonth: 7, lunarDay: 0, lunarIsLeapMonth: false } }),
    ),
  );
});

test("impossible one-time calendar dates are rejected, not auto-corrected", () => {
  assert.ok(validateEventInput(baseInput({ date: { recurrenceType: "ONE_TIME", solarDate: "2026-02-30" } })));
  assert.ok(validateEventInput(baseInput({ date: { recurrenceType: "ONE_TIME", solarDate: "30/02/2026" } })));
  assert.ok(validateEventInput(baseInput({ date: { recurrenceType: "ONE_TIME", solarDate: "2026-13-01" } })));
});

test("missing or non-numeric recurrence fields are rejected", () => {
  assert.ok(
    validateEventInput(baseInput({ date: { recurrenceType: "SOLAR_ANNUAL", solarMonth: undefined as unknown as number, solarDay: 8 } })),
  );
  assert.ok(
    validateEventInput(
      baseInput({ date: { recurrenceType: "LUNAR_ANNUAL", lunarMonth: 7, lunarDay: "15" as unknown as number, lunarIsLeapMonth: false } }),
    ),
  );
});

test("unsupported recurrence types are rejected", () => {
  assert.ok(validateEventInput(baseInput({ date: { recurrenceType: "WEEKLY" as never, solarMonth: 1, solarDay: 1 } })));
  assert.ok(validateEventInput(baseInput({ date: undefined as unknown as EventInput["date"] })));
});

test("title and eventType length limits are enforced", () => {
  assert.ok(validateEventInput(baseInput({ title: " ".repeat(5) })));
  assert.ok(validateEventInput(baseInput({ title: "a".repeat(256) })));
  assert.equal(validateEventInput(baseInput({ title: "a".repeat(255) })), null);
  assert.ok(validateEventInput(baseInput({ eventType: "x".repeat(65) })));
  assert.equal(validateEventInput(baseInput({ eventType: "x".repeat(64) })), "Loại sự kiện mặc định không hợp lệ.");
});
