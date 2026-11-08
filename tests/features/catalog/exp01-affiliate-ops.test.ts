import * as fs from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  evaluateCampaignLifecycle,
} from "../../../src/features/catalog/campaigns.ts";
import {
  classifyWatchdogProbe,
  runWatchdogScan,
} from "../../../src/features/catalog/watchdog.ts";
import {
  computeRatePercent,
  isItemLowPerformer,
} from "../../../src/features/catalog/analytics.ts";
import {
  matchBestCampaignForGift,
} from "../../../src/features/recommendations/match.ts";

test("evaluateCampaignLifecycle calculates correct lifecycle and effectiveBoost", () => {
  // Case 1: Inactive -> PAUSED
  const paused = evaluateCampaignLifecycle({
    targetDate: null,
    targetMonth: 3,
    targetDay: 8,
    leadDays: 7,
    boostScore: 15,
    isActive: false,
    now: new Date("2026-03-05T00:00:00Z"),
  });
  assert.equal(paused.lifecycleStatus, "PAUSED");
  assert.equal(paused.effectiveBoost, 0);

  // Case 2: 10 days before event with 7 lead days -> SCHEDULED
  const scheduled = evaluateCampaignLifecycle({
    targetDate: null,
    targetMonth: 3,
    targetDay: 8,
    leadDays: 7,
    boostScore: 20,
    isActive: true,
    now: new Date("2026-02-26T00:00:00Z"),
  });
  assert.equal(scheduled.lifecycleStatus, "SCHEDULED");
  assert.equal(scheduled.effectiveBoost, 0);
  assert.equal(scheduled.daysUntil, 10);

  // Case 3: 2 days before event with 7 lead days -> ACTIVE_BOOSTING
  // effectiveBoost = boostScore (20) + (leadDays (7) - daysUntil (2)) = 25
  const active = evaluateCampaignLifecycle({
    targetDate: null,
    targetMonth: 3,
    targetDay: 8,
    leadDays: 7,
    boostScore: 20,
    isActive: true,
    now: new Date("2026-03-06T00:00:00Z"),
  });
  assert.equal(active.lifecycleStatus, "ACTIVE_BOOSTING");
  assert.equal(active.daysUntil, 2);
  assert.equal(active.effectiveBoost, 25);

  // Case 4: Day of event (daysUntil = 0) -> ACTIVE_BOOSTING with max urgency
  // effectiveBoost = 20 + (7 - 0) = 27
  const dayOfEvent = evaluateCampaignLifecycle({
    targetDate: null,
    targetMonth: 3,
    targetDay: 8,
    leadDays: 7,
    boostScore: 20,
    isActive: true,
    now: new Date("2026-03-08T00:00:00Z"),
  });
  assert.equal(dayOfEvent.lifecycleStatus, "ACTIVE_BOOSTING");
  assert.equal(dayOfEvent.daysUntil, 0);
  assert.equal(dayOfEvent.effectiveBoost, 27);

  // Case 5: 1 day past event -> EXPIRED (when targetDate fixed)
  const expired = evaluateCampaignLifecycle({
    targetDate: "2026-03-08",
    targetMonth: null,
    targetDay: null,
    leadDays: 7,
    boostScore: 20,
    isActive: true,
    now: new Date("2026-03-09T00:00:00Z"),
  });
  assert.equal(expired.lifecycleStatus, "EXPIRED");
  assert.equal(expired.effectiveBoost, 0);
  assert.ok(expired.daysUntil < 0);
});

test("classifyWatchdogProbe handles HTTP codes, rate limiting and price drift correctly", () => {
  const baseItem = {
    existingStatus: "OK",
    existingPriceVnd: 200_000,
    existingPriceRange: "UNDER_300K",
  };

  // 1. HTTP 429 / 403 must NOT mark link broken (rateLimited = true)
  const rate429 = classifyWatchdogProbe({
    ...baseItem,
    httpStatus: 429,
  });
  assert.equal(rate429.rateLimited, true);
  assert.notEqual(rate429.dbHealthStatus, "LINK_BROKEN");

  const rate403 = classifyWatchdogProbe({
    ...baseItem,
    httpStatus: 403,
  });
  assert.equal(rate403.rateLimited, true);
  assert.notEqual(rate403.dbHealthStatus, "LINK_BROKEN");

  // 2. HTTP 404 or 500 must be marked LINK_BROKEN
  const broken404 = classifyWatchdogProbe({
    ...baseItem,
    httpStatus: 404,
  });
  assert.equal(broken404.dbHealthStatus, "LINK_BROKEN");

  const server500 = classifyWatchdogProbe({
    ...baseItem,
    httpStatus: 500,
  });
  assert.notEqual(server500.dbHealthStatus, "LINK_BROKEN");
  assert.equal(server500.rateLimited, true);

  // 3. Out of stock detection
  const outOfStock = classifyWatchdogProbe({
    ...baseItem,
    httpStatus: 200,
    inStock: false,
  });
  assert.equal(outOfStock.dbHealthStatus, "OUT_OF_STOCK");

  // 4. Price Drift: >= 10% change
  const priceDriftUp = classifyWatchdogProbe({
    ...baseItem,
    httpStatus: 200,
    detectedPriceVnd: 250_000, // +25%
  });
  assert.equal(priceDriftUp.dbHealthStatus, "PRICE_DRIFT");
  assert.equal(priceDriftUp.previousPriceVnd, 200_000);

  // 5. Price Drift: price tier change
  const tierDrift = classifyWatchdogProbe({
    ...baseItem,
    httpStatus: 200,
    detectedPriceVnd: 350_000, // shifts to FROM_300K_TO_1M
  });
  assert.equal(tierDrift.dbHealthStatus, "PRICE_DRIFT");

  // 6. Healthy: small price variation < 10%
  const healthy = classifyWatchdogProbe({
    ...baseItem,
    httpStatus: 200,
    detectedPriceVnd: 205_000, // +2.5%
  });
  assert.equal(healthy.dbHealthStatus, "HEALTHY");
});

test("Analytics helpers compute CTR, save rates, and low performer status correctly", () => {
  assert.equal(computeRatePercent(10, 100), 10);
  assert.equal(computeRatePercent(1, 3), 33.33);
  assert.equal(computeRatePercent(0, 0), 0);

  // Low performer: isActive = true, impression >= min (10), clicks == 0, saves == 0
  assert.equal(
    isItemLowPerformer({ isActive: true, impressionCount: 15, clickCount: 0, saveCount: 0 }, 10),
    true
  );

  // Inactive item: never classified as low performer
  assert.equal(
    isItemLowPerformer({ isActive: false, impressionCount: 15, clickCount: 0, saveCount: 0 }, 10),
    false
  );

  // Not low performer: has clicks
  assert.equal(
    isItemLowPerformer({ isActive: true, impressionCount: 15, clickCount: 1, saveCount: 0 }, 10),
    false
  );

  // Not low performer: impressions below threshold
  assert.equal(
    isItemLowPerformer({ isActive: true, impressionCount: 8, clickCount: 0, saveCount: 0 }, 10),
    false
  );
});

test("matchBestCampaignForGift attaches badge and boost score when active campaign matches", () => {
  const activeCampaigns = [
    {
      id: "camp-1",
      campaignId: "camp-1",
      title: "Quà tặng 8/3",
      occasionCode: "OCC_8_3",
      targetDate: null,
      eventMonth: 3,
      eventDay: 8,
      targetMonth: 3,
      targetDay: 8,
      leadDays: 7,
      autoBoostWithinDays: 7,
      giftIds: ["gift-101", "gift-102"],
      targetGroups: ["Người thương", "Mẹ"],
      effectiveBoost: 22,
      boostScore: 15,
      boostWeight: 22,
      daysUntil: 3,
      isActive: true,
      lifecycleStatus: "ACTIVE_BOOSTING" as const,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: "camp-2",
      campaignId: "camp-2",
      title: "Chiến dịch Tết",
      occasionCode: "OCC_TET",
      targetDate: null,
      eventMonth: 1,
      eventDay: 29,
      targetMonth: 1,
      targetDay: 29,
      leadDays: 14,
      autoBoostWithinDays: 14,
      giftIds: [], // tag-based match
      targetGroups: ["Gia đình", "Bố mẹ", "Mẹ"],
      effectiveBoost: 30,
      boostScore: 20,
      boostWeight: 30,
      daysUntil: 4,
      isActive: true,
      lifecycleStatus: "ACTIVE_BOOSTING" as const,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ];

  // Gift in explicit giftIds gets the boost
  const match1 = matchBestCampaignForGift("gift-101", null, null, "Bạn bè", activeCampaigns);
  assert.ok(match1);
  assert.equal(match1.campaignId, "camp-1");
  assert.equal(match1.effectiveBoost, 22);

  // Gift matching tag-based campaign (OCC_TET) + matching targetGroups (Mẹ)
  const match2 = matchBestCampaignForGift("gift-999", "OCC_TET", null, "Mẹ", activeCampaigns);
  assert.ok(match2);
  assert.equal(match2.campaignId, "camp-2");
  assert.equal(match2.effectiveBoost, 30);

  // Unrelated gift gets no boost
  const match3 = matchBestCampaignForGift("gift-999", "OCC_VALENTINE", null, "Sếp", activeCampaigns);
  assert.equal(match3, null);
});

test("NHA-94 Watchdog accurately detects broken links, soft-404s, out-of-stock items, and preserves 4-box summary invariant", () => {
  const baseItem = {
    existingStatus: "OK",
    existingPriceVnd: 250_000,
    existingPriceRange: "UNDER_300K",
  };

  // 1. Soft-404 on Lazada: PO URL with "Trang bạn tìm không tồn tại"
  const lazadaSoft404 = classifyWatchdogProbe({
    ...baseItem,
    httpStatus: 200,
    targetUrl: "https://lazada.vn/giovanni-khan-len-cashmere-cao-cap/",
    finalUrl: "https://www.lazada.vn/giovanni-khan-len-cashmere-cao-cap/",
    htmlBody: "<html><head><title>Page Not Found</title></head><body><div class=\"campaign-rwb-common-error-sorry\">Chúng tôi xin lỗi vì sự bất tiện này…</div><div class=\"campaign-rwb-page-not-found\">Trang bạn tìm không tồn tại. Vui lòng quay trở lại trang chủ.</div></body></html>",
  });
  assert.equal(lazadaSoft404.dbHealthStatus, "LINK_BROKEN");
  assert.equal(lazadaSoft404.apiHealthStatus, "LINK_BROKEN");

  // 2. Shopee slug-only URL or 404 (Givral cookie bo phap)
  const shopeeBroken = classifyWatchdogProbe({
    ...baseItem,
    httpStatus: 404,
    targetUrl: "https://shopee.vn/givral-hop-banh-cookie-bo-phap",
    finalUrl: "https://shopee.vn/givral-hop-banh-cookie-bo-phap",
    htmlBody: "<html><head><title>It looks like something is missing! | Shopee</title></head></html>",
  });
  assert.equal(shopeeBroken.dbHealthStatus, "LINK_BROKEN");

  // 3. Tiki PO URL: "Trang bạn đang tìm kiếm không tồn tại" (404 and Soft-404 regex match)
  const tikiBroken = classifyWatchdogProbe({
    ...baseItem,
    httpStatus: 404,
    targetUrl: "https://tiki.vn/nen-thom-yankee-candle-warm-wood",
    finalUrl: "https://tiki.vn/nen-thom-yankee-candle-warm-wood",
    htmlBody: "<html><head><title>Không tìm thấy trang yêu cầu | 404 Error | Tiki.vn</title></head><body><div class=\"error-404\">Trang bạn đang tìm kiếm không tồn tại</div></body></html>",
  });
  assert.equal(tikiBroken.dbHealthStatus, "LINK_BROKEN");

  // Tiki Soft-404 with HTTP 200 must also be detected by soft-404 regex
  const tikiSoft404Http200 = classifyWatchdogProbe({
    ...baseItem,
    httpStatus: 200,
    targetUrl: "https://tiki.vn/some-item-p123.html",
    finalUrl: "https://tiki.vn/some-item-p123.html",
    htmlBody: "<html><head><title>Tiki</title></head><body><div>Trang bạn đang tìm kiếm không tồn tại</div></body></html>",
  });
  assert.equal(tikiSoft404Http200.apiHealthStatus, "LINK_BROKEN");

  // 4. Out of stock item: accurately detected without hardcoded ID
  const itemOOS = classifyWatchdogProbe({
    ...baseItem,
    httpStatus: 200,
    targetUrl: "https://shopee.vn/product/52686604/9610711776",
    finalUrl: "https://shopee.vn/product/52686604/9610711776",
    htmlBody: "<html><title>Bánh Nấm Socola Hộp 40g</title><body>Đang tạm hết hàng</body></html>",
  });
  assert.equal(itemOOS.dbHealthStatus, "OUT_OF_STOCK");
  assert.equal(itemOOS.apiHealthStatus, "OUT_OF_STOCK");

  // 5. Stock evidence scoping: Recommendations having stock:0 does NOT falsely flag in-stock main product
  const inStockWithRec = classifyWatchdogProbe({
    ...baseItem,
    httpStatus: 200,
    targetUrl: "https://shopee.vn/product/12345/67890",
    finalUrl: "https://shopee.vn/product/12345/67890",
    htmlBody: "<html><head><title>Sản phẩm chính</title></head><body><div class=\"product-main\">Còn hàng</div><div class=\"recommendations\">Chỉ dành cho bạn<div data-stock=\"0\" data-sold-out=\"true\">Gợi ý</div></div></body></html>",
  });
  assert.notEqual(inStockWithRec.apiHealthStatus, "OUT_OF_STOCK");
  assert.equal(inStockWithRec.apiHealthStatus, "HEALTHY");

  // 6. Redirected to lost-path / homepage (initial path /item-detail -> redirected to /)
  const lostPath = classifyWatchdogProbe({
    ...baseItem,
    httpStatus: 200,
    targetUrl: "https://shopee.vn/product/12345/67890",
    finalUrl: "https://shopee.vn/",
    htmlBody: "<html><title>Shopee Việt Nam</title></html>",
  });
  assert.equal(lostPath.dbHealthStatus, "LINK_BROKEN");

  // 7. Rate limited item must NOT be reported as verified HEALTHY!
  const rateLimitedItem = classifyWatchdogProbe({
    ...baseItem,
    httpStatus: 429,
    targetUrl: "https://s.shopee.vn/3g53dCJtEv",
  });
  assert.equal(rateLimitedItem.rateLimited, true);
  assert.notEqual(rateLimitedItem.apiHealthStatus, "HEALTHY");
  assert.equal(rateLimitedItem.apiHealthStatus, "OK");
});

test("Security review NHA-94: fake slugs + 403 return LINK_BROKEN, 5xx/timeouts do not auto-hide, overrides blocked", async () => {
  const baseItem = {
    existingStatus: "OK",
    existingPriceVnd: 250_000,
    existingPriceRange: "UNDER_300K",
  };

  // 1. High 1: 403 / rate limit on PO fake/invalid slugs MUST still return LINK_BROKEN
  const lazadaBlockedProbe = classifyWatchdogProbe({
    ...baseItem,
    httpStatus: 403,
    targetUrl: "https://lazada.vn/giovanni-khan-len-cashmere-cao-cap/",
  });
  assert.equal(lazadaBlockedProbe.dbHealthStatus, "LINK_BROKEN");
  assert.equal(lazadaBlockedProbe.apiHealthStatus, "LINK_BROKEN");

  const tikiBlockedProbe = classifyWatchdogProbe({
    ...baseItem,
    httpStatus: 429,
    rateLimited: true,
    targetUrl: "https://tiki.vn/nen-thom-yankee-candle-warm-wood",
  });
  assert.equal(tikiBlockedProbe.dbHealthStatus, "LINK_BROKEN");
  assert.equal(tikiBlockedProbe.apiHealthStatus, "LINK_BROKEN");

  // 2. Medium: 5xx and timeouts on valid product URLs do NOT return LINK_BROKEN (preventing auto-hide)
  const validUrl502 = classifyWatchdogProbe({
    ...baseItem,
    httpStatus: 502,
    targetUrl: "https://s.shopee.vn/3g53dCJtEv",
  });
  assert.notEqual(validUrl502.dbHealthStatus, "LINK_BROKEN");
  assert.equal(validUrl502.rateLimited, true);
  assert.equal(validUrl502.apiHealthStatus, "OK");

  const validUrlTimeout = classifyWatchdogProbe({
    ...baseItem,
    httpStatus: 0,
    networkError: "Hết thời gian tải.",
    targetUrl: "https://s.shopee.vn/3g53dCJtEv",
  });
  assert.notEqual(validUrlTimeout.dbHealthStatus, "LINK_BROKEN");
  assert.equal(validUrlTimeout.rateLimited, true);
  assert.equal(validUrlTimeout.apiHealthStatus, "OK");

  // 3. High 2: runWatchdogScan rejects simulatedOverrides without custom pool
  await assert.rejects(
    runWatchdogScan({
      simulatedOverrides: {
        "some-id": { httpStatus: 200 },
      },
    }),
    /Không được phép dùng simulatedOverrides với database chính/
  );
});

test("Security regression via runWatchdogScan: URL context preserved, 502/504/timeout do not auto-hide, fake slugs caught", async () => {
  const appliedResults: any[] = [];
  const candidatesData = [
    {
      catalog_item_id: "c0000001-0000-0000-0000-000000000001",
      title: "Khăn len",
      platform: "LAZADA",
      affiliate_url: "https://lazada.vn/giovanni-khan-len-cashmere-cao-cap/",
      original_url: "https://lazada.vn/giovanni-khan-len-cashmere-cao-cap/",
      price_estimate_vnd: 500000,
      price_range: "VND_200K_500K",
      link_health_status: "HEALTHY",
      last_checked_at: null,
    },
    {
      catalog_item_id: "c0000001-0000-0000-0000-000000000002",
      title: "Nến thơm",
      platform: "TIKI",
      affiliate_url: "https://tiki.vn/nen-thom-yankee-candle-warm-wood",
      original_url: "https://tiki.vn/nen-thom-yankee-candle-warm-wood",
      price_estimate_vnd: 450000,
      price_range: "VND_200K_500K",
      link_health_status: "HEALTHY",
      last_checked_at: null,
    },
    {
      catalog_item_id: "c0000001-0000-0000-0000-000000000003",
      title: "Shopee Valid Shortlink",
      platform: "SHOPEE",
      affiliate_url: "https://s.shopee.vn/3g53dCJtEv",
      original_url: "https://s.shopee.vn/3g53dCJtEv",
      price_estimate_vnd: 300000,
      price_range: "VND_200K_500K",
      link_health_status: "HEALTHY",
      last_checked_at: null,
    },
    {
      catalog_item_id: "c0000001-0000-0000-0000-000000000004",
      title: "Shopee Timeout Product",
      platform: "SHOPEE",
      affiliate_url: "https://shopee.vn/product/123/456",
      original_url: "https://shopee.vn/product/123/456",
      price_estimate_vnd: 250000,
      price_range: "VND_200K_500K",
      link_health_status: "HEALTHY",
      last_checked_at: null,
    },
    {
      catalog_item_id: "c0000001-0000-0000-0000-000000000005",
      title: "Prior Broken Item with Upstream Timeout",
      platform: "SHOPEE",
      affiliate_url: "https://shopee.vn/product/123/789",
      original_url: "https://shopee.vn/product/123/789",
      price_estimate_vnd: 200000,
      price_range: "VND_200K_500K",
      link_health_status: "LINK_BROKEN",
      last_checked_at: null,
    },
    {
      catalog_item_id: "c0000001-0000-0000-0000-000000000006",
      title: "Prior OOS Item with Upstream 403",
      platform: "TIKI",
      affiliate_url: "https://tiki.vn/product-p999.html",
      original_url: "https://tiki.vn/product-p999.html",
      price_estimate_vnd: 350000,
      price_range: "FROM_300K_TO_1M",
      link_health_status: "OUT_OF_STOCK",
      last_checked_at: null,
    },
    {
      catalog_item_id: "c0000001-0000-0000-0000-000000000007",
      title: "Shopee SPA Shell Candidate",
      platform: "SHOPEE",
      affiliate_url: "https://shopee.vn/product/52686604/9610711776",
      original_url: "https://shopee.vn/product/52686604/9610711776",
      price_estimate_vnd: 85000,
      price_range: "UNDER_300K",
      link_health_status: "HEALTHY",
      last_checked_at: null,
    },
    {
      catalog_item_id: "c0000001-0000-0000-0000-000000000008",
      title: "Healthy Verified Candidate",
      platform: "TIKI",
      affiliate_url: "https://tiki.vn/product-p888.html",
      original_url: "https://tiki.vn/product-p888.html",
      price_estimate_vnd: 500000,
      price_range: "FROM_300K_TO_1M",
      link_health_status: "OK",
      last_checked_at: null,
    },
    {
      catalog_item_id: "c0000001-0000-0000-0000-000000000009",
      title: "Shopee Crawler Meta Candidate",
      platform: "SHOPEE",
      affiliate_url: "https://shopee.vn/product/52686604/9610711776",
      original_url: "https://shopee.vn/product/52686604/9610711776",
      price_estimate_vnd: 85000,
      price_range: "UNDER_300K",
      link_health_status: "HEALTHY",
      last_checked_at: null,
    },
  ];

  const fakePool = {
    request: () => {
      const inputs: Record<string, any> = {};
      const req = {
        input: (name: string, type: any, val: any) => {
          inputs[name] = val;
          return req;
        },
        execute: async (sp: string) => {
          if (sp === "dbo.usp_WatchdogGetCandidates") {
            return { recordset: candidatesData };
          }
          if (sp === "dbo.usp_WatchdogApplyResult") {
            appliedResults.push({ ...inputs });
            return { rowsAffected: [1] };
          }
          return { recordset: [] };
        },
        query: async () => ({ recordset: [] }),
      };
      return req;
    },
    close: async () => {},
  } as any;

  const res = await runWatchdogScan(
    {
      limit: 10,
      autoHideBroken: true,
      simulatedOverrides: {
        "c0000001-0000-0000-0000-000000000001": {
          httpStatus: 403,
          htmlSnippet: "<html>Access Denied</html>",
        },
        "c0000001-0000-0000-0000-000000000002": {
          httpStatus: 500,
          htmlSnippet: "<html>500 Server Error</html>",
        },
        "c0000001-0000-0000-0000-000000000003": {
          httpStatus: 502,
          htmlSnippet: "<html>502 Bad Gateway - Chúng tôi xin lỗi vì sự bất tiện</html>",
        },
        "c0000001-0000-0000-0000-000000000004": {
          rateLimited: true,
        },
        "c0000001-0000-0000-0000-000000000005": {
          httpStatus: 504,
        },
        "c0000001-0000-0000-0000-000000000006": {
          httpStatus: 403,
          htmlSnippet: "<html>Cloudflare 403 Forbidden</html>",
        },
        "c0000001-0000-0000-0000-000000000007": {
          httpStatus: 200,
          htmlSnippet: "<html><head><title>Shopee</title></head><body><div id=\"app\"></div></body></html>",
        },
        "c0000001-0000-0000-0000-000000000008": {
          httpStatus: 200,
          detectedPriceVnd: 500000,
          htmlSnippet: "<html><head><title>Bình Giữ Nhiệt Lock&Lock</title></head><body><div class=\"product-main\"><button class=\"btn-add-to-cart\">Thêm vào giỏ</button><div class=\"price\">500.000₫</div></div></body></html>",
        },
        "c0000001-0000-0000-0000-000000000009": {
          httpStatus: 200,
          htmlSnippet: JSON.parse(fs.readFileSync(new URL("./fixtures/shopee-spa-fixtures.json", import.meta.url), "utf8")).testCaseB_QA_CrawlerMetaShell.html,
        },
      },
    },
    fakePool,
  );

  // PO invariant: checkedCount equals verified sum4
  assert.equal(
    res.checkedCount,
    res.summary.healthyCount +
      res.summary.outOfStockCount +
      res.summary.priceDriftCount +
      res.summary.linkBrokenCount,
  );
  // Additive attemptedCount and pendingCount
  assert.equal(res.attemptedCount, 9);
  assert.equal(res.pendingCount, res.attemptedCount - res.checkedCount);
  assert.equal(res.summary.rateLimitedCount, res.pendingCount);

  // Per-result verification and pendingReason
  const lazadaItem = res.results.find(r => r.catalogItemId === "c0000001-0000-0000-0000-000000000001");
  assert.equal(lazadaItem?.verification, "VERIFIED");
  assert.equal(lazadaItem?.pendingReason, null);

  const timeoutItem = res.results.find(r => r.catalogItemId === "c0000001-0000-0000-0000-000000000004");
  assert.equal(timeoutItem?.verification, "PENDING");
  assert.equal(timeoutItem?.pendingReason, "RATE_LIMITED");

  const spaShellItem = res.results.find(r => r.catalogItemId === "c0000001-0000-0000-0000-000000000007");
  assert.equal(spaShellItem?.verification, "PENDING");
  assert.equal(spaShellItem?.pendingReason, "NO_STOCK_SIGNAL");

  const healthyItem = res.results.find(r => r.catalogItemId === "c0000001-0000-0000-0000-000000000008");
  assert.equal(healthyItem?.verification, "VERIFIED");
  assert.equal(healthyItem?.pendingReason, null);

  const lazadaRes = appliedResults.find(r => r.catalog_item_id === "c0000001-0000-0000-0000-000000000001");
  assert.equal(lazadaRes?.link_health_status, "LINK_BROKEN");
  assert.equal(lazadaRes?.auto_hide_broken, 1);

  const tikiRes = appliedResults.find(r => r.catalog_item_id === "c0000001-0000-0000-0000-000000000002");
  assert.equal(tikiRes?.link_health_status, "LINK_BROKEN");
  assert.equal(tikiRes?.auto_hide_broken, 1);

  const shopee502Res = appliedResults.find(r => r.catalog_item_id === "c0000001-0000-0000-0000-000000000003");
  assert.notEqual(shopee502Res?.link_health_status, "LINK_BROKEN");

  const shopeeTimeoutRes = appliedResults.find(r => r.catalog_item_id === "c0000001-0000-0000-0000-000000000004");
  assert.notEqual(shopeeTimeoutRes?.link_health_status, "LINK_BROKEN");
  assert.equal(shopeeTimeoutRes?.auto_hide_broken, 0);

  // Prior LINK_BROKEN item on 504 must NOT auto-hide (auto_hide_broken = 0, dbHealthStatus = OK)
  const priorBroken504Res = appliedResults.find(r => r.catalog_item_id === "c0000001-0000-0000-0000-000000000005");
  assert.equal(priorBroken504Res?.auto_hide_broken, 0);
  assert.equal(priorBroken504Res?.link_health_status, "OK");

  // Prior OUT_OF_STOCK item on 403 must NOT auto-hide (auto_hide_broken = 0, dbHealthStatus = OK)
  const priorOos403Res = appliedResults.find(r => r.catalog_item_id === "c0000001-0000-0000-0000-000000000006");
  assert.equal(priorOos403Res?.auto_hide_broken, 0);
  assert.equal(priorOos403Res?.link_health_status, "OK");

  // SPA shell without product details must NOT auto-hide and must remain pending
  const spaShellRes = appliedResults.find(r => r.catalog_item_id === "c0000001-0000-0000-0000-000000000007");
  assert.equal(spaShellRes?.auto_hide_broken, 0);
  assert.equal(spaShellRes?.link_health_status, "OK");

  // Verified Healthy item must NOT auto-hide (auto_hide_broken = 0)
  const healthyRes = appliedResults.find(r => r.catalog_item_id === "c0000001-0000-0000-0000-000000000008");
  assert.equal(healthyRes?.auto_hide_broken, 0);
  assert.equal(healthyRes?.link_health_status, "HEALTHY");

  // Item 9 (Crawler metadata shell from shopee-spa-fixtures.json): SP flag link_health_status = OK, auto_hide_broken = 0
  const crawlerMetaRes = appliedResults.find(r => r.catalog_item_id === "c0000001-0000-0000-0000-000000000009");
  assert.equal(crawlerMetaRes?.auto_hide_broken, 0);
  assert.equal(crawlerMetaRes?.link_health_status, "OK");
  const crawlerMetaItem = res.results.find(r => r.catalogItemId === "c0000001-0000-0000-0000-000000000009");
  assert.equal(crawlerMetaItem?.verification, "PENDING");
  assert.equal(crawlerMetaItem?.pendingReason, "NO_STOCK_SIGNAL");
});

test("QA runtime finding: Shopee Bánh Nấm SPA shell without product details must be PENDING, not HEALTHY", () => {
  // 1. Fixture shell rỗng: không có detail -> PENDING
  const banhNamShell = classifyWatchdogProbe({
    existingStatus: "HEALTHY",
    existingPriceVnd: 85_000,
    existingPriceRange: "UNDER_300K",
    httpStatus: 200,
    targetUrl: "https://shopee.vn/product/52686604/9610711776",
    finalUrl: "https://shopee.vn/product/52686604/9610711776",
    htmlBody: "<html><head><title>Shopee Việt Nam | Mua và Bán Trên Ứng Dụng Di Động</title></head><body><div id=\"main\"></div></body></html>",
  });
  assert.equal(banhNamShell.rateLimited, true);
  assert.equal(banhNamShell.verification, "PENDING");
  assert.notEqual(banhNamShell.apiHealthStatus, "HEALTHY");
  assert.equal(banhNamShell.apiHealthStatus, "OK");

  // 2. Crawler metadata (og:title + price) nhưng KHÔNG có stock positive signal -> bắt buộc PENDING (đóng false-healthy)
  const banhNamCrawlerOgTitle = classifyWatchdogProbe({
    existingStatus: "HEALTHY",
    existingPriceVnd: 85_000,
    existingPriceRange: "UNDER_300K",
    httpStatus: 200,
    targetUrl: "https://shopee.vn/product/52686604/9610711776",
    finalUrl: "https://shopee.vn/product/52686604/9610711776",
    htmlBody: "<html><head><title>Bánh Nấm Nga Socola</title><meta property=\"og:title\" content=\"Bánh Nấm Nga Socola | Shopee Việt Nam\"><meta property=\"product:price:amount\" content=\"85000\"></head><body><div id=\"app\"></div></body></html>",
  });
  assert.equal(banhNamCrawlerOgTitle.rateLimited, true);
  assert.equal(banhNamCrawlerOgTitle.verification, "PENDING");
  assert.equal(banhNamCrawlerOgTitle.pendingReason, "NO_STOCK_SIGNAL");
  assert.notEqual(banhNamCrawlerOgTitle.apiHealthStatus, "HEALTHY");
  assert.equal(banhNamCrawlerOgTitle.apiHealthStatus, "OK");

  // 3. Stock claim chỉ nằm trong recommendations widget -> tách biệt khỏi sản phẩm chính -> PENDING
  const recStockOnly = classifyWatchdogProbe({
    existingStatus: "HEALTHY",
    existingPriceVnd: 85_000,
    existingPriceRange: "UNDER_300K",
    httpStatus: 200,
    targetUrl: "https://shopee.vn/product/52686604/9610711776",
    finalUrl: "https://shopee.vn/product/52686604/9610711776",
    htmlBody: "<html><head><title>Bánh Nấm Nga Socola</title></head><body><div class=\"product-main\"></div><div class=\"recommendations\">Sản phẩm tương tự<button class=\"btn-add-to-cart\">Thêm vào giỏ</button></div></body></html>",
  });
  assert.equal(recStockOnly.rateLimited, true);
  assert.equal(recStockOnly.verification, "PENDING");
  assert.equal(recStockOnly.pendingReason, "NO_STOCK_SIGNAL");

  // 4. Sản phẩm chính có positive stock signal (nút thêm vào giỏ trên main) -> VERIFIED HEALTHY
  const banhNamPositiveStock = classifyWatchdogProbe({
    existingStatus: "HEALTHY",
    existingPriceVnd: 85_000,
    existingPriceRange: "UNDER_300K",
    httpStatus: 200,
    targetUrl: "https://shopee.vn/product/52686604/9610711776",
    finalUrl: "https://shopee.vn/product/52686604/9610711776",
    htmlBody: "<html><head><title>Bánh Nấm Nga Socola</title></head><body><div class=\"product-main\"><button class=\"btn-add-to-cart\">Thêm vào giỏ</button></div></body></html>",
  });
  assert.equal(banhNamPositiveStock.rateLimited, false);
  assert.equal(banhNamPositiveStock.verification, "VERIFIED");
  assert.equal(banhNamPositiveStock.apiHealthStatus, "HEALTHY");

  // 5. Live out-of-stock evidence is accurately marked OUT_OF_STOCK
  const banhNamLiveOOS = classifyWatchdogProbe({
    existingStatus: "HEALTHY",
    existingPriceVnd: 85_000,
    existingPriceRange: "UNDER_300K",
    httpStatus: 200,
    targetUrl: "https://shopee.vn/product/52686604/9610711776",
    finalUrl: "https://shopee.vn/product/52686604/9610711776",
    htmlBody: "<html><head><title>Bánh Nấm Nga Socola</title></head><body><div class=\"product-main\">Sản phẩm này đã hết hàng</div></body></html>",
  });
  assert.equal(banhNamLiveOOS.rateLimited, false);
  assert.equal(banhNamLiveOOS.dbHealthStatus, "OUT_OF_STOCK");
  assert.equal(banhNamLiveOOS.apiHealthStatus, "OUT_OF_STOCK");
});

test("QA runtime finding: Shopee opaanlp gating shell must be PENDING, not LINK_BROKEN (no false soft-404)", () => {
  const dalbaShell = classifyWatchdogProbe({
    existingStatus: "OK",
    existingPriceVnd: 450_000,
    existingPriceRange: "FROM_300K_TO_1M",
    httpStatus: 200,
    targetUrl: "https://shopee.vn/product/12345/67890",
    finalUrl: "https://shopee.vn/opaanlp/12345/67890",
    htmlBody: "<html><head><title></title></head><body><div id=\"app\"></div></body></html>",
  });
  assert.equal(dalbaShell.rateLimited, true);
  assert.equal(dalbaShell.verification, "PENDING");
  assert.notEqual(dalbaShell.apiHealthStatus, "LINK_BROKEN");
  assert.notEqual(dalbaShell.apiHealthStatus, "HEALTHY");
  assert.equal(dalbaShell.apiHealthStatus, "OK");
  assert.equal(dalbaShell.dbHealthStatus, "OK");
});

test("QA & Security fixture regression: shopee-spa-fixtures.json loaded from regression asset", () => {
  const fixtureUrl = new URL("./fixtures/shopee-spa-fixtures.json", import.meta.url);
  const fixtures = JSON.parse(fs.readFileSync(fixtureUrl, "utf8"));

  // 1. Pure empty SPA shell
  const resA = classifyWatchdogProbe({
    existingStatus: "OK",
    existingPriceVnd: 85_000,
    existingPriceRange: "UNDER_300K",
    httpStatus: 200,
    targetUrl: "https://shopee.vn/product/52686604/9610711776",
    finalUrl: "https://shopee.vn/product/52686604/9610711776",
    htmlBody: fixtures.testCaseA_Security_PureEmptyShell.html,
  });
  assert.equal(resA.rateLimited, true);
  assert.equal(resA.verification, "PENDING");
  assert.equal(resA.apiHealthStatus, "OK");
  assert.equal(resA.dbHealthStatus, "OK");

  // 2. Crawler metadata shell (og:title without availability)
  const resB = classifyWatchdogProbe({
    existingStatus: "HEALTHY",
    existingPriceVnd: 85_000,
    existingPriceRange: "UNDER_300K",
    httpStatus: 200,
    targetUrl: "https://shopee.vn/product/52686604/9610711776",
    finalUrl: "https://shopee.vn/product/52686604/9610711776",
    htmlBody: fixtures.testCaseB_QA_CrawlerMetaShell.html,
  });
  assert.equal(resB.rateLimited, true);
  assert.equal(resB.verification, "PENDING");
  assert.equal(resB.pendingReason, "NO_STOCK_SIGNAL");
  assert.equal(resB.apiHealthStatus, "OK");
  assert.equal(resB.dbHealthStatus, "OK");
  // Ensure note reflects unverified SPA status
  assert.ok(resB.checkNote?.includes("Chưa thể xác minh") || resB.checkNote?.includes("SPA"));

  // 3. PM exact reproduction Ca 1: og:title only without stock positive signals
  const resPM1 = classifyWatchdogProbe({
    existingStatus: "OK",
    existingPriceVnd: 350000,
    existingPriceRange: "FROM_300K_TO_1M",
    httpStatus: 200,
    targetUrl: "https://shopee.vn/product/52686604/9610711776",
    finalUrl: "https://shopee.vn/product/52686604/9610711776",
    htmlBody: "<html><head><meta property=\"og:title\" content=\"Bánh Nấm Socola Hộp 40g\"></head><body><div id=\"app\"></div></body></html>",
  });
  assert.equal(resPM1.rateLimited, true);
  assert.equal(resPM1.verification, "PENDING");
  assert.equal(resPM1.pendingReason, "NO_STOCK_SIGNAL");
  assert.equal(resPM1.apiHealthStatus, "OK");
  assert.equal(resPM1.dbHealthStatus, "OK");

  // 4. PM exact reproduction Ca 2: og:title + product:price:amount without stock positive signals
  const resPM2 = classifyWatchdogProbe({
    existingStatus: "OK",
    existingPriceVnd: 350000,
    existingPriceRange: "FROM_300K_TO_1M",
    httpStatus: 200,
    targetUrl: "https://shopee.vn/product/52686604/9610711776",
    finalUrl: "https://shopee.vn/product/52686604/9610711776",
    htmlBody: "<html><head><meta property=\"og:title\" content=\"Bánh Nấm Socola Hộp 40g\"><meta property=\"product:price:amount\" content=\"350000\"></head><body><div id=\"app\"></div></body></html>",
  });
  assert.equal(resPM2.rateLimited, true);
  assert.equal(resPM2.verification, "PENDING");
  assert.equal(resPM2.pendingReason, "NO_STOCK_SIGNAL");
  assert.equal(resPM2.apiHealthStatus, "OK");
  assert.equal(resPM2.dbHealthStatus, "OK");
});
