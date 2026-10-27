import assert from "node:assert/strict";
import { test } from "node:test";
import { shouldSuggestWarmth } from "../../src/features/dashboard/warmth.ts";

test("shouldSuggestWarmth only triggers for 'Bạn thân' when over 30 days since last contact", () => {
  const now = new Date("2026-10-28T00:00:00Z");

  // Never contacted -> suggest for Bạn thân
  assert.equal(shouldSuggestWarmth("Bạn thân", null, now), true);
  // Never contacted -> do NOT suggest for other groups
  assert.equal(shouldSuggestWarmth("Gia đình", null, now), false);
  assert.equal(shouldSuggestWarmth("Người thương", null, now), false);
  assert.equal(shouldSuggestWarmth("Bạn bè", null, now), false);

  // 31 days ago -> suggest for Bạn thân
  const day31Ago = new Date(now.getTime() - 31 * 24 * 60 * 60 * 1000);
  assert.equal(shouldSuggestWarmth("Bạn thân", day31Ago, now), true);
  assert.equal(shouldSuggestWarmth("Gia đình", day31Ago, now), false);
  assert.equal(shouldSuggestWarmth("Bạn bè", day31Ago, now), false);

  // Exactly 30 days ago -> false
  const day30Ago = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  assert.equal(shouldSuggestWarmth("Bạn thân", day30Ago, now), false);

  // 10 days ago -> false
  const day10Ago = new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000);
  assert.equal(shouldSuggestWarmth("Bạn thân", day10Ago, now), false);

  // Future date -> false
  const future = new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000);
  assert.equal(shouldSuggestWarmth("Bạn thân", future, now), false);
});
