import assert from "node:assert/strict";
import { test } from "node:test";
import { exportTables, type ExportTable } from "../../../src/features/account/export-types.ts";
import { exportCsv } from "../../../src/features/account/export.ts";

test("exportTables contains exactly 23 tables in canonical order", () => {
  assert.equal(exportTables.length, 23);
  const expected = [
    "settings",
    "consents",
    "relationshipGroups",
    "relatives",
    "relativeTags",
    "interactions",
    "eventTypes",
    "events",
    "eventParticipants",
    "eventCompletions",
    "reminders",
    "gifts",
    "giftItems",
    "giftDeliveries",
    "giftDeliveryEvents",
    "giftFollowups",
    "dateJourneys",
    "journeyStops",
    "journeyStopParticipants",
    "journeyStopGifts",
    "journeyStopMedia",
    "relativeWishlistLinks",
    "reminderStageLogs",
  ];
  assert.deepEqual([...exportTables], expected);
});

test("exportCsv rejects unsupported tables", async () => {
  const fakeTx = {} as any;
  await assert.rejects(
    (async () => {
      for await (const _ of exportCsv(fakeTx, "user-id", "unsupported_table" as any)) {}
    })(),
    /Bảng xuất không được hỗ trợ/
  );
});

test("export queries do not leak sensitive bearer secrets (share_token) and include required legal columns", async () => {
  // Read export.ts source code to verify static SQL contracts
  const fs = await import("node:fs/promises");
  const exportSrc = await fs.readFile(new URL("../../../src/features/account/export.ts", import.meta.url), "utf8");

  // relativeWishlistLinks must NOT export share_token
  assert.ok(exportSrc.includes("relativeWishlistLinks:"));
  assert.ok(!exportSrc.match(/relativeWishlistLinks:[^}]+share_token/));
  assert.ok(exportSrc.includes("guest_consent_at,guest_consent_policy_version"));

  // consents must export evidence_minimal
  assert.ok(exportSrc.includes("evidence_minimal FROM dbo.ConsentRecords"));

  // relatives must include 9 V030 columns
  const v030Cols = [
    "closeness_score",
    "sender_pronoun",
    "receiver_pronoun",
    "preferences_summary",
    "quiz_age_group",
    "quiz_lifestyle",
    "quiz_budget_range",
    "quiz_nearest_occasion",
    "quiz_completed_at",
  ];
  for (const col of v030Cols) {
    assert.ok(exportSrc.includes(col), `relatives query missing V030 column: ${col}`);
  }
});
