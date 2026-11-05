import assert from "node:assert/strict";
import { test } from "node:test";
import { isSuggestedGift } from "../../src/features/gifts/suggestion-source.ts";

test("suggested gifts cannot be edited, including records saved before the source marker", () => {
  assert.equal(isSuggestedGift({ giftNameSnapshot: "Hộp trà thảo mộc...", directProductUrl: "https://shopee.vn/search?keyword=tra%20thao%20moc" }), true);
  assert.equal(isSuggestedGift({ giftNameSnapshot: "Nồi chiên không dầu mini 4L", directProductUrl: "https://shopee.vn/search?keyword=noi%20chien%20khong%20dau%20mini" }), true);
  assert.equal(isSuggestedGift({ giftNameSnapshot: "Quà bất kỳ", notes: '{"suggested":true}' }), true);
  assert.equal(isSuggestedGift({ giftNameSnapshot: "Quà nhập tay", directProductUrl: "https://shopee.vn/search?keyword=tra%20thao%20moc" }), false);
  assert.equal(isSuggestedGift({ giftNameSnapshot: "Quà nhập tay", notes: "Ghi chú" }), false);
  assert.equal(isSuggestedGift({ giftNameSnapshot: "Quà catalog", catalogItemId: "any" }), true);
});
