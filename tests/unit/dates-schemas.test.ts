import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createJourneySchema,
  createStopSchema,
  datesListQuerySchema,
  reorderStopsSchema,
  stopPatchSchema,
} from "../../src/features/dates/schemas.ts";

const relativeId = "11111111-1111-4111-8111-111111111111";
const mediaId = "22222222-2222-4222-8222-222222222222";

function baseStop() {
  return { orderIndex: 0, timeSlot: "EVENING" as const, locationName: "Bờ hồ" };
}

test("journey schema applies defaults to a valid journey and stop", () => {
  const result = createJourneySchema.safeParse({
    title: "Buổi hẹn đầu tiên",
    journeyDate: "2026-11-05",
    stops: [baseStop()],
  });

  assert.equal(result.success, true);
  if (result.success) {
    assert.equal(result.data.theme, "GOLDEN_SUN");
    assert.equal(result.data.stops[0].expenseCurrency, "VND");
    assert.deepEqual(result.data.stops[0].payer, { type: "USER" });
  }
});

test("journey schema rejects a custom time without a specific time", () => {
  const result = createJourneySchema.safeParse({
    title: "Buổi hẹn tối",
    journeyDate: "2026-11-05",
    stops: [{ ...baseStop(), timeSlot: "CUSTOM" }],
  });

  assert.equal(result.success, false);
});

test("journey schema enforces unique participants and a participant payer", () => {
  const duplicateParticipants = createJourneySchema.safeParse({
    title: "Buổi hẹn",
    journeyDate: "2026-11-05",
    stops: [{
      ...baseStop(),
      participants: [{ relativeId }, { relativeId }],
    }],
  });
  const missingPayer = createJourneySchema.safeParse({
    title: "Buổi hẹn",
    journeyDate: "2026-11-05",
    stops: [{ ...baseStop(), payer: { type: "PARTICIPANT", relativeId } }],
  });

  assert.equal(duplicateParticipants.success, false);
  assert.equal(missingPayer.success, false);
});

test("create-stop schema excludes journey-managed fields and rejects them as input", () => {
  const valid = createStopSchema.safeParse({ locationName: "Quán cà phê", timeSlot: "NOON" });
  const invalid = createStopSchema.safeParse({
    locationName: "Quán cà phê",
    timeSlot: "NOON",
    orderIndex: 0,
  });

  assert.equal(valid.success, true);
  assert.equal(invalid.success, false);
});

test("stop patches allow partial updates but reject empty or duplicate ID lists", () => {
  assert.equal(stopPatchSchema.safeParse({ locationAddress: "Quận 1" }).success, true);
  assert.equal(stopPatchSchema.safeParse({}).success, false);
  assert.equal(stopPatchSchema.safeParse({ timeSlot: "CUSTOM", specificTime: null }).success, false);
  assert.equal(stopPatchSchema.safeParse({ mediaIds: [mediaId, mediaId] }).success, false);
});

test("query and reorder schemas reject reversed date ranges and duplicate stops", () => {
  assert.equal(datesListQuerySchema.safeParse({ from: "2026-11-06", to: "2026-11-05" }).success, false);
  assert.equal(reorderStopsSchema.safeParse({ stopIds: [relativeId, relativeId] }).success, false);
});
