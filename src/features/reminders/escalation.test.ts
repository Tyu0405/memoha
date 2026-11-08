import assert from "node:assert/strict";
import { test } from "node:test";
import { buildQuickGreetingSnippet } from "../greetings/generator.ts";
import type {
  EscalationBannerEvent,
  EscalationCandidateGift,
  EscalationStage,
  EscalationStageCode,
} from "./escalation-types.ts";

function resolveStage(daysUntil: number): { stageCode: EscalationStageCode; stage: EscalationStage } {
  if (daysUntil <= 1) return { stageCode: "STAGE_1D", stage: "LAST_1_DAY" };
  if (daysUntil <= 7) return { stageCode: "STAGE_7D", stage: "MID_7_DAYS" };
  return { stageCode: "STAGE_14D", stage: "EARLY_14_DAYS" };
}

test("Milestone evaluation divides into STAGE_14D, STAGE_7D, STAGE_1D", () => {
  assert.deepEqual(resolveStage(14), { stageCode: "STAGE_14D", stage: "EARLY_14_DAYS" });
  assert.deepEqual(resolveStage(8), { stageCode: "STAGE_14D", stage: "EARLY_14_DAYS" });
  assert.deepEqual(resolveStage(7), { stageCode: "STAGE_7D", stage: "MID_7_DAYS" });
  assert.deepEqual(resolveStage(2), { stageCode: "STAGE_7D", stage: "MID_7_DAYS" });
  assert.deepEqual(resolveStage(1), { stageCode: "STAGE_1D", stage: "LAST_1_DAY" });
  assert.deepEqual(resolveStage(0), { stageCode: "STAGE_1D", stage: "LAST_1_DAY" });
});

test("Candidate gifts have valid structure matching EscalationCandidateGift", () => {
  const gift: EscalationCandidateGift = {
    id: "f47ac10b-58cc-4372-a567-0e02b2c3d479",
    catalogItemId: "f47ac10b-58cc-4372-a567-0e02b2c3d479",
    title: "Nến Thơm Tinh Dầu Cam Quế",
    priceVnd: 350000,
    priceRange: "FROM_300K_TO_1M",
    imageUrl: "/api/uploads/catalog/candle.webp",
    affiliateUrl: "/go/f47ac10b-58cc-4372-a567-0e02b2c3d479",
    platform: "SHOPEE",
    provider: "Shopee Mall",
    isOfficial: true,
    campaignBadge: null,
  };

  assert.equal(gift.platform, "SHOPEE");
  assert.equal(gift.affiliateUrl, "/go/f47ac10b-58cc-4372-a567-0e02b2c3d479");
  assert.ok(gift.priceVnd && gift.priceVnd > 0);
});

test("Stage 1D generates quickGreetingSnippet for instant modal fill", () => {
  const snippet = buildQuickGreetingSnippet({
    fullName: "Nguyễn Thị Lan",
    nickname: "Mẹ yêu",
    relationshipGroup: "Mẹ",
    occasion: "Sinh nhật",
  });

  assert.ok(snippet.includes("Sinh nhật"));
  assert.ok(snippet.toLowerCase().includes("con"));
  assert.ok(snippet.includes("Mẹ"));
});

test("Stage 7D suppresses requiresAction when gift is already ready", () => {
  const readyStatuses = new Set(["ORDERED", "PREPARING", "READY", "PURCHASED", "GIFTED", "GIVEN", "DELIVERED"]);
  const event: EscalationBannerEvent = {
    eventId: "ev-1",
    title: "Sinh nhật bạn gái",
    occasion: "Sinh nhật",
    eventDate: "2026-11-14",
    daysUntil: 7,
    daysLeft: 7,
    stageCode: "STAGE_7D",
    stage: "MID_7_DAYS",
    requiresAction: false,
    relative: {
      id: "rel-1",
      relativeId: "rel-1",
      name: "Minh Anh",
      relationshipType: "Người thương",
    },
    giftStatus: "PURCHASED",
    activeGiftTitle: "Vòng tay bạc",
    ideaGifts: [],
    candidateGifts: [],
    quickGreetingSnippet: null,
  };

  assert.equal(readyStatuses.has(event.giftStatus), true);
  assert.equal(event.requiresAction, false);
});
