import { test } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { extractOne, enrichGift, parsedPage, slugTitle } from "../../../src/features/catalog/metadata-extractor.ts";
import { safeFetch } from "../../../src/features/catalog/safe-fetch.ts";
import { catalogStorageKey, deleteUploadedObject, getUploadedObject } from "../../../src/server/uploads/storage.ts";

test("Shopee shortlink OpenGraph decodes product details", () => {
  const page = parsedPage(`<meta property="og:title" content="d&#39;Alba mặt nạ ngủ phục hồi qua đêm"><meta property="og:description" content="Mặt nạ dưỡng da"><meta property="og:image" content="https://down-vn.img.susercontent.com/file/product"><meta property="og:site_name" content="Shopee">`);
  assert.match(page.title, /d'Alba/);
  assert.match(page.description, /Mặt nạ/);
  assert.match(page.image, /img\.susercontent\.com/);
  assert.equal(page.provider, "Shopee");
  const enriched = enrichGift(page.title, page.description);
  assert.ok(enriched.tags.some(tag => tag.text === "#cham_soc_da"));
  assert.ok(enriched.tags.some(tag => tag.text === "#di_ung_my_pham"));
  assert.ok(enriched.groups.includes("Người thương"));
  assert.ok(enriched.groups.includes("Bản thân"));
});

test("Shopee numeric destination remains readable", () => {
  assert.equal(slugTitle("https://shopee.vn/opaanlp/1806348695/55913200112"), "Sản phẩm Shopee #55913200112");
});

test("real Shopee shortlink extracts title and mirrors source image to S3", {skip: process.env.CATALOG_LIVE_TEST !== "1"}, async () => {
  const input = "https://s.shopee.vn/4fxb4mVD6S";
  const preview = await safeFetch(input);
  assert.equal(preview.contentType, "text/html");
  const source = parsedPage(preview.bytes.toString("utf8"));
  assert.match(source.title, /d'Alba/i);
  assert.match(source.image, /img\.susercontent\.com/);
  const sourceImage = await safeFetch(source.image);
  const expectedWebp = await sharp(sourceImage.bytes, {limitInputPixels: 40_000_000}).resize(600, 600, {fit: "inside", withoutEnlargement: true}).webp({quality: 78}).toBuffer();
  const item = await extractOne(input);
  assert.ok(item.imageUrl);
  assert.ok(item.tags);
  try {
    assert.match(item.title, /d'Alba/i);
    assert.equal(item.platform, "SHOPEE");
    assert.match(item.imageUrl, /^\/api\/uploads\/catalog\/.+\.webp$/);
    assert.notEqual(item.imageUrl, "https://images.unsplash.com/photo-1549465220-1a8b9238cd48?auto=format&fit=crop&w=800&q=80");
    const bytes = await getUploadedObject(catalogStorageKey(item.imageUrl.split("/").at(-1)!));
    assert.ok(bytes && bytes.subarray(0, 4).toString() === "RIFF", "S3 must contain a WebP image");
    assert.deepEqual(bytes, expectedWebp, "S3 image must come from Shopee CDN, not a placeholder");
    assert.equal(item.provider, "d'Alba");
    assert.ok(item.tags.some(tag => tag.text === "#cham_soc_da"));
  } finally {
    await deleteUploadedObject(catalogStorageKey(item.imageUrl.split("/").at(-1)!));
  }
});
