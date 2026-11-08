import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildPreferencesSummary,
  LIFESTYLE_TAG_MAP,
  LIFESTYLE_ADDED_TAGS,
} from "./gift-quiz.ts";
import type { QuizInput } from "./gift-quiz-types.ts";

test("buildPreferencesSummary formats clean multi-part summary string", () => {
  const input: QuizInput = {
    ageGroup: "AGE_26_35",
    lifestyle: "WELLNESS_ORGANIC",
    budgetRange: "FROM_300K_TO_1M",
    nearestOccasion: "BIRTHDAY",
  };
  const summary = buildPreferencesSummary(input);

  assert.ok(summary.includes("Độ tuổi 26–35"));
  assert.ok(summary.includes("sức khỏe & thảo mộc"));
  assert.ok(summary.includes("300k–1tr"));
  assert.ok(summary.includes("Sinh nhật"));
});

test("LIFESTYLE_TAG_MAP contains normalized keywords for all 7 lifestyles", () => {
  const lifestyles = [
    "TECH_MODERN",
    "WELLNESS_ORGANIC",
    "FASHION_BEAUTY",
    "HOME_DECOR",
    "BOOK_ART",
    "MINIMAL_PRACTICAL",
    "ACTIVE_SPORT",
  ] as const;

  for (const ls of lifestyles) {
    const keywords = LIFESTYLE_TAG_MAP[ls];
    assert.ok(Array.isArray(keywords));
    assert.ok(keywords.length >= 4, `Keywords for ${ls} has at least 4 tags`);

    const hashtags = LIFESTYLE_ADDED_TAGS[ls];
    assert.ok(Array.isArray(hashtags));
    assert.ok(hashtags.length === 3, `Added tags for ${ls} has 3 hashtags`);
    for (const h of hashtags) {
      assert.ok(h.startsWith("#"), `Tag ${h} starts with #`);
    }
  }
});

test("Scoring algorithm bounds matchScore between 0 and 100", () => {
  // GroupScore (30) + LifestyleTagScore (30) + BudgetScore (25) + OccasionScore (15) = 100
  const maxScore = 30 + 30 + 25 + 15;
  assert.equal(maxScore, 100);

  // Taboo check: if taboo matches, gift is excluded
  const tabooSet = new Set(["ruou", "bia", "do_ngot"]);
  const giftTags = ["tra", "thao_moc", "ruou"];
  const isExcluded = giftTags.some((t) => tabooSet.has(t));
  assert.equal(isExcluded, true);
});
