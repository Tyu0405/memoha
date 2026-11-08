import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { TOUR_STEPS, TOTAL_SCREENS } from "../../src/components/onboarding-tour/tour-steps.ts";
import { GET as catalogPlacesRedirect } from "../../src/app/(admin)/catalog/places/route.ts";
import { NextRequest } from "next/server";

test("Phase 3B - Spotlight Guided Tour 7 Screens / 21 Steps", () => {
  assert.equal(TOTAL_SCREENS, 7, "Total screens must be exactly 7");
  assert.equal(TOUR_STEPS.length, 21, "Total tour steps must be exactly 21");

  // Verify Chapter 6 (Places)
  const step17 = TOUR_STEPS[16];
  assert.equal(step17.step, 17);
  assert.equal(step17.route, "/places");
  assert.equal(step17.anchor, "places-ai-recommendations");

  const step18 = TOUR_STEPS[17];
  assert.equal(step18.step, 18);
  assert.equal(step18.route, "/places");
  assert.equal(step18.anchor, "places-my-private-list");

  const step19 = TOUR_STEPS[18];
  assert.equal(step19.step, 19);
  assert.equal(step19.route, "/places");
  assert.equal(step19.anchor, "places-community-stories");

  // Verify Chapter 7 (Settings)
  const step20 = TOUR_STEPS[19];
  assert.equal(step20.step, 20);
  assert.equal(step20.route, "/settings");
  assert.equal(step20.anchor, "settings-privacy-cards");

  const step21 = TOUR_STEPS[20];
  assert.equal(step21.step, 21);
  assert.equal(step21.route, "/settings");
  assert.equal(step21.anchor, "settings-gmail-offsets");
});

test("Phase 3B - App Shell Navigation contains Places in user and catalog nav", async () => {
  const appShellSrc = await readFile(
    new URL("../../src/components/app-shell.tsx", import.meta.url),
    "utf8"
  );

  assert.ok(
    appShellSrc.includes('{ href: "/places", label: "Địa điểm", icon: MapPin }'),
    "app-shell must include /places in userNavItems"
  );
  assert.ok(
    appShellSrc.includes('{ href: "/admin/places", label: "Địa điểm & Duyệt bài", icon: MapPin }'),
    "app-shell must include /admin/places in catalogNavItems"
  );
  assert.ok(
    appShellSrc.includes("Xem lại toàn bộ 7 chặng hướng dẫn sử dụng"),
    "app-shell must describe 7 chapters in tour tooltip"
  );
});

test("Phase 3B - Catalog places legacy URL redirects to /admin/places", () => {
  const req = new NextRequest("http://localhost:3001/catalog/places");
  const res = catalogPlacesRedirect(req);
  assert.equal(res.status, 307);
  assert.ok(res.headers.get("location")?.endsWith("/admin/places"));
});

test("Phase 3B - Places Page and Components adhere to data-tour anchors", async () => {
  const placesViewSrc = await readFile(
    new URL("../../src/components/places/places-view.tsx", import.meta.url),
    "utf8"
  );

  assert.ok(
    placesViewSrc.includes('data-tour="places-ai-recommendations"'),
    "places-view must contain places-ai-recommendations anchor"
  );
  assert.ok(
    placesViewSrc.includes('data-tour="places-my-private-list"'),
    "places-view must contain places-my-private-list anchor"
  );
  assert.ok(
    placesViewSrc.includes('data-tour="places-add-btn"'),
    "places-view must contain places-add-btn anchor"
  );
  assert.ok(
    placesViewSrc.includes('data-tour="places-community-stories"'),
    "places-view must contain places-community-stories anchor"
  );
  assert.ok(
    placesViewSrc.includes('data-tour="places-community-write-btn"'),
    "places-view must contain places-community-write-btn anchor"
  );
  assert.ok(
    placesViewSrc.includes("Ví dụ minh họa · Thẻ mẫu"),
    "places-view must display sample place card cue on empty state"
  );
  assert.ok(
    placesViewSrc.includes("thirdPartyConsentAttested"),
    "places-view share modal must enforce third-party consent attestation"
  );
});

test("Phase 3B - Dates Journey Builder integrates AI Places suggestion", async () => {
  const builderSrc = await readFile(
    new URL("../../src/components/dates/journey-builder.tsx", import.meta.url),
    "utf8"
  );

  assert.ok(
    builderSrc.includes('data-tour="dates-ai-places-suggest-btn"'),
    "journey-builder must contain dates-ai-places-suggest-btn"
  );
  assert.ok(
    builderSrc.includes("/api/places/recommendations"),
    "journey-builder must fetch /api/places/recommendations"
  );
  assert.ok(
    builderSrc.includes("locationName"),
    "journey-builder must handle locationName prefill from query"
  );
});

test("Phase 3B - Public Quiz Wizard complies with Dual Explicit CTA law", async () => {
  const wizardSrc = await readFile(
    new URL("../../src/components/public-quiz/public-quiz-wizard.tsx", import.meta.url),
    "utf8"
  );

  // Verify zero pre-checked checkboxes
  assert.ok(
    wizardSrc.includes("const [consentReminders, setConsentReminders] = useState(false);"),
    "consentReminders must default to false"
  );
  assert.ok(
    wizardSrc.includes("const [consentAffiliate, setConsentAffiliate] = useState(false);"),
    "consentAffiliate must default to false"
  );

  // Verify dual explicit CTA modes
  assert.ok(
    wizardSrc.includes('handleClaim("REMINDERS_AND_AFFILIATE")'),
    "wizard must support REMINDERS_AND_AFFILIATE CTA mode"
  );
  assert.ok(
    wizardSrc.includes('handleClaim("REMINDERS_ONLY")'),
    "wizard must support REMINDERS_ONLY CTA mode"
  );

  // Verify taboo rescue chip
  assert.ok(
    wizardSrc.includes("Cô ấy dễ tính, không kiêng kỵ gì cả"),
    "wizard must provide taboo rescue chip"
  );

  // Verify smart breakout guide
  assert.ok(
    wizardSrc.includes("browserHandoff"),
    "wizard must handle browserHandoff"
  );
});
