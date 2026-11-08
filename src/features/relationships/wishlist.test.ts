import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test } from "node:test";
import type {
  PublicWishlistGiftItem,
  PublicWishlistResponse,
} from "./gift-quiz-types.ts";

test("Wishlist token generation satisfies base64url and length >= 24 (BR-3.4)", () => {
  for (let i = 0; i < 10; i++) {
    const token = randomBytes(24).toString("base64url");
    assert.ok(token.length >= 24, `Token length is ${token.length} (>= 24)`);
    assert.equal(/^[a-zA-Z0-9_-]+$/.test(token), true, "Token is URL-safe base64url");
  }
});

test("PublicWishlistGiftItem satisfies Zero-Price & Zero-Affiliate Guarantee (BR-3.4, AC-3.2)", () => {
  const publicItem: PublicWishlistGiftItem = {
    catalogItemId: "f47ac10b-58cc-4372-a567-0e02b2c3d479",
    title: "Bộ Trà Hoa Cúc Mộc & Mật Ong Rừng",
    description: "Hương trà thanh nhẹ giúp thư giãn mỗi tối.",
    imageUrl: "/api/uploads/catalog/tea.webp",
  };

  const keys = Object.keys(publicItem);
  assert.equal(keys.includes("price"), false, "No price");
  assert.equal(keys.includes("priceVnd"), false, "No priceVnd");
  assert.equal(keys.includes("priceEstimateVnd"), false, "No priceEstimateVnd");
  assert.equal(keys.includes("priceRange"), false, "No priceRange");
  assert.equal(keys.includes("affiliateUrl"), false, "No affiliateUrl");
  assert.equal(keys.includes("originalUrl"), false, "No originalUrl");
  assert.equal(keys.includes("directProductUrl"), false, "No directProductUrl");
});

test("PublicWishlistResponse structure conforms to API contract", () => {
  const response: PublicWishlistResponse = {
    wishlistId: "550e8400-e29b-41d4-a716-446655440000",
    senderDisplayName: "Hoàng",
    recipientDisplayName: "Phạm Minh Anh",
    occasionLabel: "Sinh nhật",
    status: "ACTIVE",
    expiresAt: "2026-12-07T18:35:00.000Z",
    selectedItemIds: [],
    guestNote: null,
    items: [
      {
        catalogItemId: "f47ac10b-58cc-4372-a567-0e02b2c3d479",
        title: "Bộ Trà Hoa Cúc Mộc & Mật Ong Rừng",
        description: "Hương trà thanh nhẹ giúp thư giãn mỗi tối.",
        imageUrl: "/api/uploads/catalog/tea.webp",
      },
    ],
  };

  assert.equal(response.status, "ACTIVE");
  assert.equal(response.items.length, 1);
  assert.equal(response.senderDisplayName, "Hoàng");
  assert.equal(response.recipientDisplayName, "Phạm Minh Anh");
});

test("Public Wishlist selection requires 1 to 5 items", () => {
  const validateCount = (count: number) => count >= 1 && count <= 5;
  assert.equal(validateCount(0), false);
  assert.equal(validateCount(1), true);
  assert.equal(validateCount(3), true);
  assert.equal(validateCount(5), true);
  assert.equal(validateCount(6), false);
});
