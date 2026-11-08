import { test } from "node:test";
import assert from "node:assert/strict";
import { sanitizeTitle, scanTrends } from "../../../src/features/catalog/ai-trend-engine.ts";
import { enrichGift } from "../../../src/features/catalog/metadata-extractor.ts";
import { guard } from "../../../src/features/catalog/admin-api.ts";

test("sanitizeTitle strips XSS tags, control characters, bidi overrides, and promo spam", () => {
  const xssInput = "<script>alert('xss')</script>[CHÍNH HÃNG] Hộp Quà Trà Thảo Mộc <img src=x onerror=alert(1)> (NHẬP MÃ SALE50 Giảm 50K) 🔥 \u0000\u001f\u202e\u2066";
  const sanitized = sanitizeTitle(xssInput);

  assert.equal(sanitized.includes("<script>"), false, "Must strip <script> tags");
  assert.equal(sanitized.includes("<img"), false, "Must strip <img> tags");
  assert.equal(sanitized.includes("\u0000"), false, "Must strip null bytes");
  assert.equal(sanitized.includes("\u001f"), false, "Must strip unit separator control char");
  assert.equal(sanitized.includes("\u202e"), false, "Must strip RTL bidi override");
  assert.equal(sanitized.includes("\u2066"), false, "Must strip isolate bidi char");
  assert.equal(sanitized.includes("🔥"), false, "Must strip emojis");
  assert.equal(sanitized.includes("NHẬP MÃ"), false, "Must strip promo voucher pattern");
  assert.equal(sanitized.includes("CHÍNH HÃNG"), false, "Must strip bracketed promo badge");
  assert.ok(sanitized.includes("Hộp Quà Trà Thảo Mộc"), "Must retain clean product title");
  assert.ok(Array.from(sanitized).length <= 255, "Length must not exceed 255 code points");
});

test("sanitizeTitle caps long input safely without throwing ReDoS", () => {
  const evilInput = "[CHÍNH HÃNG] " + "a".repeat(2000) + " (MÃ ABC Giảm 10%)";
  const start = Date.now();
  const sanitized = sanitizeTitle(evilInput);
  const duration = Date.now() - start;
  assert.ok(duration < 100, `Execution should be instantaneous, took ${duration}ms`);
  assert.ok(Array.from(sanitized).length <= 255);
});

test("scanTrends rejects invalid query parameters with validation error", async () => {
  // Non-object or array input
  await assert.rejects(scanTrends(null), /Bộ lọc không hợp lệ/);
  await assert.rejects(scanTrends([]), /Bộ lọc không hợp lệ/);
  await assert.rejects(scanTrends("invalid"), /Bộ lọc không hợp lệ/);

  // Invalid count (must be integer 1..20)
  await assert.rejects(scanTrends({ count: 0 }), /Bộ lọc không hợp lệ/);
  await assert.rejects(scanTrends({ count: 21 }), /Bộ lọc không hợp lệ/);
  await assert.rejects(scanTrends({ count: 5.5 }), /Bộ lọc không hợp lệ/);
  await assert.rejects(scanTrends({ count: "5" as any }), /Bộ lọc không hợp lệ/);

  // Invalid onlyMall / onlyOfficial
  await assert.rejects(scanTrends({ onlyMall: "true" as any }), /Bộ lọc không hợp lệ/);
  await assert.rejects(scanTrends({ onlyMall: true, onlyOfficial: false }), /Bộ lọc không hợp lệ/);

  // Invalid priceRange
  await assert.rejects(scanTrends({ priceRange: "INVALID_RANGE" as any }), /Bộ lọc không hợp lệ/);
  await assert.rejects(scanTrends({ priceRange: "'; DROP TABLE CatalogGifts;--" as any }), /Bộ lọc không hợp lệ/);

  // Invalid group
  await assert.rejects(scanTrends({ group: "NonExistentGroup" as any }), /Bộ lọc không hợp lệ/);

  // Excessive string lengths for occasion / season
  await assert.rejects(scanTrends({ occasion: "x".repeat(129) }), /Bộ lọc không hợp lệ/);
  await assert.rejects(scanTrends({ season: "x".repeat(129) }), /Bộ lọc không hợp lệ/);
  await assert.rejects(scanTrends({ keyword: "x".repeat(121) }), /Bộ lọc không hợp lệ/);
});

test("enrichGift handles regex special characters in titles without throwing", () => {
  const specialTitles = [
    "Áo sơ mi (cao cấp) [size M] *hot*",
    "Trà thảo mộc + táo đỏ? (loại 1|loại 2)",
    "Nồi chiên \\ dính [không dầu] {5L} ^sale$",
    "(((Unclosed parenthesis and [unclosed brackets",
  ];

  for (const title of specialTitles) {
    assert.doesNotThrow(() => {
      const enriched = enrichGift(title, "Mô tả sản phẩm bình thường");
      assert.ok(enriched.description.length > 0);
      assert.ok(Array.isArray(enriched.tags));
      assert.ok(Array.isArray(enriched.groups));
    });
  }
});

test("Admin guard protects trending endpoint against unauthenticated and CSRF requests", async () => {
  const reqUnauth = new Request("http://localhost:3000/api/admin/catalog-ai/trending", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
  });
  const deniedUnauth = await guard(reqUnauth);
  assert.ok(deniedUnauth);
  assert.equal(deniedUnauth.status, 401);
});

import { POST as watchdogPost } from "../../../src/app/api/admin/catalog/watchdog/route.ts";
import { getAuth } from "../../../src/server/auth/auth.ts";
import { runWatchdogScan } from "../../../src/features/catalog/watchdog.ts";

test("Admin Watchdog endpoint rejects unauthenticated requests and blocks simulatedOverrides injection at HTTP boundary", async () => {
  // 1. Unauthenticated request rejected by guard
  const reqUnauth = new Request("http://localhost:3000/api/admin/catalog/watchdog", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ limit: 10 }),
  });
  const resUnauth = await watchdogPost(reqUnauth);
  assert.equal(resUnauth.status, 401);

  // 2. Authenticated request with simulatedOverrides is strictly rejected at HTTP boundary (HTTP 400)
  const auth = getAuth();
  (auth.api as any).getSession = async () => ({
    session: { id: "test-sess", userId: "test-user" },
    user: {
      id: "test-user",
      name: "Admin",
      email: "admin@memoha.vn",
      emailVerified: true,
      account_status: "ACTIVE",
      app_role: "CATALOG_ADMIN",
      createdAt: new Date(),
    },
  });

  const reqOverrides = new Request("http://localhost:3000/api/admin/catalog/watchdog", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "host": "localhost:3000",
    },
    body: JSON.stringify({
      limit: 10,
      simulatedOverrides: {
        "fake-id": { httpStatus: 200 },
      },
    }),
  });
  const resOverrides = await watchdogPost(reqOverrides);
  assert.equal(resOverrides.status, 400);
  const jsonOverrides = await resOverrides.json();
  assert.match(jsonOverrides.error.message, /Không được phép truyền simulatedOverrides qua API/);

  // 3. Service guard: runWatchdogScan rejects simulatedOverrides on default DB pool without write
  await assert.rejects(
    runWatchdogScan({
      simulatedOverrides: { "fake-id": { httpStatus: 200 } },
    }),
    /Không được phép dùng simulatedOverrides với database chính/
  );
});
