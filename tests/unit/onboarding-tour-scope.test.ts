import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveTourScope } from "../../src/components/onboarding-tour/tour-scope.ts";

test("resolveTourScope: 8 supported scopes with correct counts and source indices", () => {
  // 1. Home / Dashboard (2 steps)
  const home = resolveTourScope("/home");
  assert.equal(home.available, true);
  assert.equal(home.screenId, "home");
  assert.deepEqual(home.sourceIndices, [0, 1]);
  assert.equal(home.localSteps.length, 2);
  assert.equal(home.localSteps[0].anchor, "home-overview");
  assert.equal(home.localSteps[1].anchor, "home-upcoming-calendar");

  // 2. Relationships (5 steps)
  const rel = resolveTourScope("/relationships");
  assert.equal(rel.available, true);
  assert.equal(rel.screenId, "relationships");
  assert.deepEqual(rel.sourceIndices, [2, 3, 4, 5, 6]);
  assert.equal(rel.localSteps.length, 5);
  assert.equal(rel.localSteps[0].anchor, "rel-add-btn");
  assert.equal(rel.localSteps[4].anchor, "rel-greeting-quiz-actions");

  // 3. Interactions (3 steps)
  const int = resolveTourScope("/interactions");
  assert.equal(int.available, true);
  assert.equal(int.screenId, "interactions");
  assert.deepEqual(int.sourceIndices, [7, 8, 9]);
  assert.equal(int.localSteps.length, 3);
  assert.equal(int.localSteps[0].anchor, "int-journal-overview");
  assert.equal(int.localSteps[2].anchor, "int-add-btn");

  // 4. Events (2 steps)
  const evt = resolveTourScope("/events");
  assert.equal(evt.available, true);
  assert.equal(evt.screenId, "events");
  assert.deepEqual(evt.sourceIndices, [10, 11]);
  assert.equal(evt.localSteps.length, 2);
  assert.equal(evt.localSteps[0].anchor, "evt-types-btn");
  assert.equal(evt.localSteps[1].anchor, "evt-add-btn");

  // 5. Gifts Ideas (2 steps)
  const giftsIdeas = resolveTourScope("/gifts");
  assert.equal(giftsIdeas.available, true);
  assert.equal(giftsIdeas.screenId, "gifts-ideas");
  assert.deepEqual(giftsIdeas.sourceIndices, [12, 13]);
  assert.equal(giftsIdeas.localSteps.length, 2);
  assert.equal(giftsIdeas.localSteps[0].anchor, "gift-system-recommendations");
  assert.equal(giftsIdeas.localSteps[1].anchor, "gift-add-and-list");

  // 6. Gifts Board (2 steps)
  const giftsBoard = resolveTourScope("/gifts/board");
  assert.equal(giftsBoard.available, true);
  assert.equal(giftsBoard.screenId, "gifts-board");
  assert.deepEqual(giftsBoard.sourceIndices, [14, 15]);
  assert.equal(giftsBoard.localSteps.length, 2);
  assert.equal(giftsBoard.localSteps[0].anchor, "gift-status-board");
  assert.equal(giftsBoard.localSteps[1].anchor, "gift-kanban-dragdrop");

  // 7. Places (3 steps)
  const places = resolveTourScope("/places");
  assert.equal(places.available, true);
  assert.equal(places.screenId, "places");
  assert.deepEqual(places.sourceIndices, [16, 17, 18]);
  assert.equal(places.localSteps.length, 3);
  assert.equal(places.localSteps[0].anchor, "places-ai-recommendations");
  assert.equal(places.localSteps[2].anchor, "places-community-stories");

  // 8. Settings (2 steps)
  const settings = resolveTourScope("/settings");
  assert.equal(settings.available, true);
  assert.equal(settings.screenId, "settings");
  assert.deepEqual(settings.sourceIndices, [19, 20]);
  assert.equal(settings.localSteps.length, 2);
  assert.equal(settings.localSteps[0].anchor, "settings-privacy-cards");
  assert.equal(settings.localSteps[1].anchor, "settings-gmail-offsets");
});

test("resolveTourScope: Query alias resolution for Gifts tabs", () => {
  // ?tab=ideas -> gifts-ideas (2 steps)
  const ideas = resolveTourScope("/gifts", "?tab=ideas");
  assert.equal(ideas.available, true);
  assert.equal(ideas.screenId, "gifts-ideas");
  assert.equal(ideas.localSteps.length, 2);

  // ?tab=board -> gifts-board (2 steps)
  const board = resolveTourScope("/gifts", "?tab=board");
  assert.equal(board.available, true);
  assert.equal(board.screenId, "gifts-board");
  assert.equal(board.localSteps.length, 2);

  // ?tab=status -> gifts-board (2 steps)
  const status = resolveTourScope("/gifts", "?tab=status");
  assert.equal(status.available, true);
  assert.equal(status.screenId, "gifts-board");
  assert.equal(status.localSteps.length, 2);
});

test("resolveTourScope: Relationships query handling", () => {
  // Query with id: normal detail view
  const relDetail = resolveTourScope("/relationships", "?id=some-uuid");
  assert.equal(relDetail.available, true);
  assert.equal(relDetail.screenId, "relationships");
  assert.equal(relDetail.localSteps.length, 5);

  // Query with new=1: creation dialog open, defer tour
  const relNew = resolveTourScope("/relationships", "?new=1");
  assert.equal(relNew.available, false);
  assert.ok(relNew.message);
});

test("resolveTourScope: Unsupported routes return available=false without borrowing global steps", () => {
  // Dates routes
  assert.equal(resolveTourScope("/dates").available, false);
  assert.equal(resolveTourScope("/dates/new").available, false);
  assert.equal(resolveTourScope("/dates/123/edit").available, false);

  // Timeline & Gift-ideas standalone route
  assert.equal(resolveTourScope("/timeline").available, false);
  assert.equal(resolveTourScope("/gift-ideas").available, false);

  // Events new (must not prefix match /events)
  assert.equal(resolveTourScope("/events/new").available, false);

  // Admin routes
  assert.equal(resolveTourScope("/catalog").available, false);
  assert.equal(resolveTourScope("/admin/places").available, false);
  assert.equal(resolveTourScope("/admin/users").available, false);

  // All unsupported return clear message
  const unsupp = resolveTourScope("/timeline");
  assert.equal(unsupp.message, "Màn hình này chưa có hướng dẫn riêng.");
});
