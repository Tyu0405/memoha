import assert from "node:assert/strict";
import { test } from "node:test";
import { validateAffiliateUrl } from "../../src/features/catalog/validate-url.ts";

test("affiliate URL requires HTTPS and an allowlisted hostname", () => {
  assert.equal(validateAffiliateUrl("https://shop.example/p", ["shop.example"]).host, "shop.example");
  assert.equal(validateAffiliateUrl("https://m.shop.example/p", ["shop.example"]).hostname, "m.shop.example");
  for (const url of ["http://shop.example/p", "javascript:alert(1)", "//shop.example/p", "https://shopee.vn.evil.example/p", "https://user@shop.example/p"]) {
    assert.throws(() => validateAffiliateUrl(url, ["shopee.vn", "shop.example"]));
  }
  assert.throws(() => validateAffiliateUrl("", ["shop.example"]));
});
