import { test } from "node:test";
import assert from "node:assert/strict";
import sql from "mssql";
import { createCatalogPool } from "../../../src/server/db/pools.ts";
import { deleteUnusedCatalogGift, isCatalogGiftId, publishCatalogGift } from "../../../src/features/catalog/repository.ts";
import { approveDraft, createDraft } from "../../../src/features/catalog/drafts-repository.ts";

const dbTest = { skip: process.env.CATALOG_DB_TEST !== "1" };
const gift = (title: string) => ({ title, platform: "SHOPEE", affiliateUrl: "https://shopee.vn/nha113-fixture", originalUrl: "https://shopee.vn/nha113-fixture", tags: [{ type: "LIKE" as const, text: "#nha113" }], groups: ["Chung" as const] });

async function exists(id: string) {
  const pool = createCatalogPool();
  try { await pool.connect(); return (await pool.request().input("id", sql.UniqueIdentifier, id).query("SELECT 1 FROM dbo.CatalogGifts WHERE catalog_item_id=@id")).recordset.length === 1; } finally { await pool.close(); }
}

test("NHA-113 isCatalogGiftId rejects non-UUID ids", () => {
  assert.equal(isCatalogGiftId("not-a-uuid"), false);
  assert.equal(isCatalogGiftId("123"), false);
  assert.equal(isCatalogGiftId("' OR 1=1 --"), false);
  assert.equal(isCatalogGiftId("3f2b1c4e-5a6d-4e7f-8a9b-0c1d2e3f4a5b"), true);
});

test("NHA-113 unused fixture is deleted; unknown id is NOT_FOUND", dbTest, async () => {
  const created = await publishCatalogGift("nha113", gift("NHA-113 unused fixture"));
  assert.equal(await deleteUnusedCatalogGift(created.catalogItemId), "DELETED");
  assert.equal(await exists(created.catalogItemId), false);
  assert.equal(await deleteUnusedCatalogGift("00000000-0000-4000-8000-000000000113"), "NOT_FOUND");
});

test("NHA-113 gift linked to an approved draft is blocked with DRAFT_LINKED, not a generic error", dbTest, async () => {
  const draft = await createDraft(gift("NHA-113 draft fixture"));
  const approved = await approveDraft(draft.draftId) as { catalogItemId: string };
  try {
    assert.equal(await deleteUnusedCatalogGift(approved.catalogItemId), "DRAFT_LINKED");
    assert.equal(await exists(approved.catalogItemId), true, "linked gift must be preserved");
  } finally {
    // fixture-only cleanup: remove our own draft row, then our own gift
    const pool = createCatalogPool();
    try {
      await pool.connect();
      await pool.request().input("d", sql.UniqueIdentifier, draft.draftId).query("DELETE dbo.CatalogGiftDrafts WHERE draft_id=@d");
    } finally { await pool.close(); }
    await deleteUnusedCatalogGift(approved.catalogItemId);
  }
});
