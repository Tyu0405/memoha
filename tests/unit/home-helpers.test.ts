import test from "node:test";
import assert from "node:assert/strict";
import {
  getInitials,
  getGreeting,
  computeDaysLeft,
  getGiftBadgeForEvent,
  formatVietnameseDate,
} from "../../src/features/dashboard/home-helpers.ts";
import { shouldSuggestWarmth } from "../../src/features/dashboard/warmth.ts";

test("BR-AVATAR-01 (v1.5): initials generation for >= 2 words takes first and last word initials", () => {
  assert.equal(getInitials("Nguyễn Văn Ba"), "NB");
  assert.equal(getInitials("Minh Anh"), "MA");
  assert.equal(getInitials("Cô Hạnh"), "CH");
  assert.equal(getInitials("Bà Ngoại"), "BN");
  assert.equal(getInitials("Mẹ Lan"), "ML");
});

test("BR-AVATAR-01 (v1.5): initials generation for 1 word takes 1 initial letter", () => {
  assert.equal(getInitials("Ba"), "B");
  assert.equal(getInitials("Mẹ"), "M");
  assert.equal(getInitials("Linh"), "L");
  assert.equal(getInitials("Tuấn"), "T");
});

test("BR-WARMTH-01: supports CLOSE_FRIEND system code and legacy 'Bạn thân'", () => {
  const now = new Date("2026-11-01T10:00:00Z");
  const over30Days = new Date("2026-09-20T10:00:00Z");
  const under30Days = new Date("2026-10-25T10:00:00Z");

  // systemCode = CLOSE_FRIEND
  assert.equal(shouldSuggestWarmth("CLOSE_FRIEND", null, now), true);
  assert.equal(shouldSuggestWarmth("CLOSE_FRIEND", over30Days, now), true);
  assert.equal(shouldSuggestWarmth("CLOSE_FRIEND", under30Days, now), false);

  // other system codes
  assert.equal(shouldSuggestWarmth("FAMILY", null, now), false);
  assert.equal(shouldSuggestWarmth("ROMANTIC", null, now), false);
  assert.equal(shouldSuggestWarmth("ACQUAINTANCE", null, now), false);

  // legacy 'Bạn thân'
  assert.equal(shouldSuggestWarmth("Bạn thân", null, now), true);
  assert.equal(shouldSuggestWarmth("Bạn thân", over30Days, now), true);
  assert.equal(shouldSuggestWarmth("Bạn thân", under30Days, now), false);
});

test("BR-TIME-01 & BR-NAME-01: greeting across time ranges", () => {
  const morning = new Date("2026-11-01T07:00:00");
  const noon = new Date("2026-11-01T12:30:00");
  const afternoon = new Date("2026-11-01T16:45:00");
  const evening = new Date("2026-11-01T20:00:00");

  assert.equal(getGreeting(morning, "An").timeGreeting, "Chào buổi sáng");
  assert.equal(getGreeting(noon, "An").timeGreeting, "Chào buổi trưa");
  assert.equal(getGreeting(afternoon, "An").timeGreeting, "Chào buổi chiều");
  assert.equal(getGreeting(evening, "An").timeGreeting, "Chào buổi tối");

  // Name handling
  assert.equal(getGreeting(afternoon, "Hoàng").name, "Hoàng");
  assert.equal(getGreeting(morning, "").name, null);
  assert.equal(getGreeting(morning, null).name, null);
});

test("BR-EVENT-01: calendar days difference according to Asia/Ho_Chi_Minh", () => {
  const now = new Date("2026-11-01T08:00:00+07:00");
  assert.equal(computeDaysLeft("2026-11-01", now), 0);
  assert.equal(computeDaysLeft("2026-11-03", now), 2);
  assert.equal(computeDaysLeft("2026-11-14", now), 13);
  assert.equal(computeDaysLeft("2026-11-20", now), 19);
});

test("BR-GIFT-LINK-01: priority GIVEN > READY > ORDERED > IDEA > unlinked", () => {
  const eventId = "evt-1";
  
  // Unlinked
  assert.equal(getGiftBadgeForEvent(eventId, []).label, "Chưa liên kết quà");

  // IDEA
  assert.equal(
    getGiftBadgeForEvent(eventId, [{ eventId, status: "IDEA" } as any]).label,
    "Có ý tưởng quà"
  );

  // ORDERED over IDEA
  assert.equal(
    getGiftBadgeForEvent(eventId, [
      { eventId, status: "IDEA" },
      { eventId, status: "ORDERED" },
    ] as any).label,
    "Đã đặt quà"
  );

  // READY over ORDERED
  assert.equal(
    getGiftBadgeForEvent(eventId, [
      { eventId, status: "ORDERED" },
      { eventId, status: "READY" },
    ] as any).label,
    "Quà đã sẵn sàng"
  );

  // GIVEN over READY
  assert.equal(
    getGiftBadgeForEvent(eventId, [
      { eventId, status: "READY" },
      { eventId, status: "GIVEN" },
    ] as any).label,
    "Đã tặng quà"
  );
});

test("formatVietnameseDate formats Sunday Nov 1, 2026 correctly", () => {
  const date = new Date("2026-11-01T10:00:00");
  assert.equal(formatVietnameseDate(date), "Chủ Nhật, 1 tháng 11, 2026");
});
