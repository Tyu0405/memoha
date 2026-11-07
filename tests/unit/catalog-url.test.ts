import assert from "node:assert/strict";
import { test } from "node:test";
import { validateAffiliateUrl } from "../../src/features/catalog/validate-url.ts";

test("affiliate URL allows HTTP and HTTPS on any domain", () => {
  assert.equal(validateAffiliateUrl("https://shop.example/p").href, "https://shop.example/p");
  assert.equal(validateAffiliateUrl("http://shop.example/p").href, "http://shop.example/p");
  assert.equal(validateAffiliateUrl("https://any-domain.example/p").hostname, "any-domain.example");

  for (const url of ["javascript:alert(1)", "//shop.example/p", "https://user@shop.example/p"]) {
    assert.throws(() => validateAffiliateUrl(url));
  }
  assert.throws(() => validateAffiliateUrl(""));
});
