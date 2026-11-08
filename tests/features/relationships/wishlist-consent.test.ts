import assert from "node:assert/strict";
import { test } from "node:test";
import { submitPublicWishlist, WishlistError } from "../../../src/features/relationships/wishlist.ts";
import { POST as wishlistPost } from "../../../src/app/api/wishlist/[token]/route.ts";

test("submitPublicWishlist requires guestConsentAccepted === true before touching DB", async () => {
  // Missing guestConsentAccepted
  await assert.rejects(
    submitPublicWishlist("mock-valid-token-length-at-least-24-chars", {
      selectedItemIds: ["11111111-1111-4111-8111-111111111111"],
    }),
    (err: any) => {
      assert.equal(err.name, "WishlistError");
      assert.equal(err.statusCode, 400);
      assert.match(err.message, /Vui lòng xác nhận đồng ý/i);
      return true;
    }
  );

  // guestConsentAccepted: false
  await assert.rejects(
    submitPublicWishlist("mock-valid-token-length-at-least-24-chars", {
      selectedItemIds: ["11111111-1111-4111-8111-111111111111"],
      guestConsentAccepted: false,
    }),
    (err: any) => {
      assert.equal(err.statusCode, 400);
      assert.match(err.message, /Vui lòng xác nhận đồng ý/i);
      return true;
    }
  );

  // guestConsentAccepted: "true" (string is rejected)
  await assert.rejects(
    submitPublicWishlist("mock-valid-token-length-at-least-24-chars", {
      selectedItemIds: ["11111111-1111-4111-8111-111111111111"],
      guestConsentAccepted: "true" as any,
    }),
    (err: any) => {
      assert.equal(err.statusCode, 400);
      assert.match(err.message, /Vui lòng xác nhận đồng ý/i);
      return true;
    }
  );
});

test("POST /api/wishlist/[token] returns HTTP 400 when guestConsentAccepted is not true", async () => {
  const req = new Request("http://localhost:3001/api/wishlist/mock-token-length-24-chars-valid", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      selectedItemIds: ["11111111-1111-4111-8111-111111111111"],
      guestNote: "Chúc mừng sinh nhật",
      guestConsentAccepted: false,
    }),
  });

  const res = await wishlistPost(req, { params: Promise.resolve({ token: "mock-token-length-24-chars-valid" }) });
  assert.equal(res.status, 400);
  const json = await res.json();
  assert.match(json.message, /Vui lòng xác nhận đồng ý để gửi lựa chọn quà tặng và lời nhắn đến người gửi/i);
  assert.equal(json.error.message, json.message);
});

test("POST /api/wishlist/[token] returns HTTP 404 for invalid token length with consent", async () => {
  const req = new Request("http://localhost:3001/api/wishlist/short", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      selectedItemIds: ["11111111-1111-4111-8111-111111111111"],
      guestConsentAccepted: true,
    }),
  });

  const res = await wishlistPost(req, { params: Promise.resolve({ token: "short" }) });
  assert.equal(res.status, 404);
});
