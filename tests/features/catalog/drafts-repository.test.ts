import { test } from "node:test";
import assert from "node:assert/strict";
import { createDraft, deleteDraft, getDraft, updateDraft } from "../../../src/features/catalog/drafts-repository.ts";

test("draft update accepts missing updatedAt and still checks explicit stale timestamp", {skip: process.env.CATALOG_DB_TEST !== "1"}, async () => {
  const draft = await createDraft({
    title: "NHA-78 regression draft", platform: "SHOPEE", affiliateUrl: "https://shopee.vn/test-product",
    originalUrl: "https://shopee.vn/test-product", tags: [{type: "LIKE", text: "#test"}], groups: ["Chung"],
  });
  try {
    const updated = await updateDraft(draft.draftId, {title: "NHA-78 updated draft"});
    assert.equal(updated.title, "NHA-78 updated draft");
    assert.equal((await getDraft(draft.draftId))?.title, "NHA-78 updated draft");
    await assert.rejects(updateDraft(draft.draftId, {title: "stale write", updatedAt: "2000-01-01T00:00:00.000Z"}),
      error => (error as {statusCode?: number}).statusCode === 409);
  } finally {
    await deleteDraft(draft.draftId);
  }
});
