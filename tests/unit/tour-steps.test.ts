import { test } from "node:test";
import assert from "node:assert/strict";
import { TOUR_STEPS, TOTAL_SCREENS } from "../../src/components/onboarding-tour/tour-steps.ts";

test("TOUR_STEPS contains exactly 21 canonical tour steps in sequential order (7 screens)", () => {
  assert.equal(TOUR_STEPS.length, 21);
  assert.equal(TOTAL_SCREENS, 7);
  TOUR_STEPS.forEach((step, index) => {
    assert.equal(step.step, index + 1);
    assert.ok(step.anchor, `Step ${index + 1} must have an anchor`);
    assert.ok(step.route, `Step ${index + 1} must have a route`);
    assert.ok(step.title, `Step ${index + 1} must have a title`);
    assert.ok(step.description, `Step ${index + 1} must have a description`);
  });
});

test("Canonical anchors match 21 tour steps across 7 screens", () => {
  const expectedAnchors = [
    "home-overview",
    "home-upcoming-calendar",
    "rel-add-btn",
    "rel-groups-manage",
    "rel-birthday-notes",
    "rel-likes-taboos",
    "rel-greeting-quiz-actions",
    "int-journal-overview",
    "int-types-btn",
    "int-add-btn",
    "evt-types-btn",
    "evt-add-btn",
    "gift-system-recommendations",
    "gift-add-and-list",
    "gift-status-board",
    "gift-kanban-dragdrop",
    "places-ai-recommendations",
    "places-my-private-list",
    "places-community-stories",
    "settings-privacy-cards",
    "settings-gmail-offsets",
  ];

  const actualAnchors = TOUR_STEPS.map((s) => s.anchor);
  assert.deepEqual(actualAnchors, expectedAnchors);
});

test("Step routes align with the 7 chapters", () => {
  assert.equal(TOUR_STEPS[0].route, "/home");
  assert.equal(TOUR_STEPS[1].route, "/home");
  assert.equal(TOUR_STEPS[2].route, "/relationships");
  assert.equal(TOUR_STEPS[3].route, "/relationships");
  assert.equal(TOUR_STEPS[4].route, "/relationships");
  assert.equal(TOUR_STEPS[5].route, "/relationships");
  assert.equal(TOUR_STEPS[6].route, "/relationships");
  assert.equal(TOUR_STEPS[7].route, "/interactions");
  assert.equal(TOUR_STEPS[8].route, "/interactions");
  assert.equal(TOUR_STEPS[9].route, "/interactions");
  assert.equal(TOUR_STEPS[10].route, "/events");
  assert.equal(TOUR_STEPS[11].route, "/events");
  assert.equal(TOUR_STEPS[12].route, "/gifts");
  assert.equal(TOUR_STEPS[13].route, "/gifts");
  assert.equal(TOUR_STEPS[14].route, "/gifts/board");
  assert.equal(TOUR_STEPS[15].route, "/gifts/board");
  assert.equal(TOUR_STEPS[16].route, "/places");
  assert.equal(TOUR_STEPS[17].route, "/places");
  assert.equal(TOUR_STEPS[18].route, "/places");
  assert.equal(TOUR_STEPS[19].route, "/settings");
  assert.equal(TOUR_STEPS[20].route, "/settings");
});
