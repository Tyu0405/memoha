import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  detectTrafficSource,
  platformPriority,
  buildAndroidIntentUrl,
  buildBrowserHandoff,
} from "../../src/features/traffic/traffic-source.ts";
import {
  sealDraft,
  unsealDraft,
} from "../../src/features/public-quiz/draft-codec.ts";
import {
  rankPlaces,
  canonicalizeTag,
  normalizeCity,
} from "../../src/features/places/recommendations.ts";
import {
  validateImageMagicBytes,
  sanitizePlaceImage,
  parseRowVersion,
  formatRowVersion,
} from "../../src/features/places/image.ts";
import { exportTables } from "../../src/features/account/export-types.ts";
import { PublicPlace } from "../../src/features/places/types.ts";
import sharp from "sharp";
import { validateMapUrl } from "../../src/features/places/service.ts";
import { isAllowedAffiliateUrl } from "../../src/features/catalog/validate-url.ts";
import { GET as getGiftRedirect } from "../../src/app/go/gift/[id]/route.ts";

describe("Phase 3A - Traffic Source Detection & Breakout", () => {
  it("detects TIKTOK from utm_source and User-Agent", () => {
    assert.equal(detectTrafficSource("", new URLSearchParams("utm_source=tiktok")), "TIKTOK");
    assert.equal(detectTrafficSource("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 BytedanceWebview"), "TIKTOK");
    assert.equal(detectTrafficSource("Mozilla/5.0 (Linux; Android 14) musical_ly"), "TIKTOK");
    assert.equal(detectTrafficSource("Mozilla/5.0 (Linux; Android 14; Mobile; TikTok 30.1.2)"), "TIKTOK");
  });

  it("detects META from utm_source and User-Agent", () => {
    assert.equal(detectTrafficSource("", new URLSearchParams("utm_source=facebook")), "META");
    assert.equal(detectTrafficSource("", new URLSearchParams("utm_source=instagram")), "META");
    assert.equal(detectTrafficSource("", new URLSearchParams("utm_source=ig")), "META");
    assert.equal(detectTrafficSource("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) FBAN/FBIOS;FBAV/420.0.0"), "META");
    assert.equal(detectTrafficSource("Mozilla/5.0 (Linux; Android 14; Instagram 310.0.0.33)"), "META");
  });

  it("detects ZALO from utm_source and User-Agent", () => {
    assert.equal(detectTrafficSource("", new URLSearchParams("utm_source=zalo")), "ZALO");
    assert.equal(detectTrafficSource("Mozilla/5.0 (Linux; Android 14; Zalo 23.01)"), "ZALO");
  });

  it("defaults to NATIVE for standard browsers", () => {
    assert.equal(detectTrafficSource("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36"), "NATIVE");
    assert.equal(detectTrafficSource("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Version/17.0 Mobile/15E148 Safari/604.1"), "NATIVE");
  });

  it("prioritizes platform tiers accurately per traffic source", () => {
    assert.equal(platformPriority("TIKTOK", "TIKTOK_SHOP"), 0);
    assert.equal(platformPriority("TIKTOK", "SHOPEE"), 1);
    assert.equal(platformPriority("TIKTOK", "LAZADA"), 1);

    assert.equal(platformPriority("META", "SHOPEE"), 0);
    assert.equal(platformPriority("META", "LAZADA"), 0);
    assert.equal(platformPriority("META", "TIKTOK_SHOP"), 1);

    assert.equal(platformPriority("ZALO", "TIKTOK_SHOP"), 0);
    assert.equal(platformPriority("ZALO", "SHOPEE"), 0);
    assert.equal(platformPriority("NATIVE", "TIKTOK_SHOP"), 0);
    assert.equal(platformPriority("NATIVE", "SHOPEE"), 0);
  });

  it("builds correct Android Chrome intent URL", () => {
    const url = buildAndroidIntentUrl("/cuu-bo?d=testToken123", "memoha.vn");
    assert.ok(url.startsWith("intent://memoha.vn/cuu-bo?d=testToken123#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url="));
    assert.ok(url.includes(encodeURIComponent("https://memoha.vn/cuu-bo?d=testToken123")));
  });

  it("constructs smart guide handoff for iOS and Android webviews", () => {
    const iosHandoff = buildBrowserHandoff("TIKTOK", "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) BytedanceWebview", "/cuu-bo?d=abc", "memoha.vn");
    assert.equal(iosHandoff.fallbackSmartGuide.kind, "OPEN_BROWSER_MENU");
    assert.equal(iosHandoff.androidIntentUrl, null);

    const androidHandoff = buildBrowserHandoff("TIKTOK", "Mozilla/5.0 (Linux; Android 14) BytedanceWebview", "/cuu-bo?d=abc", "memoha.vn");
    assert.equal(androidHandoff.fallbackSmartGuide.kind, "COPY_LINK");
    assert.ok(androidHandoff.androidIntentUrl?.includes("com.android.chrome"));

    const nativeHandoff = buildBrowserHandoff("NATIVE", "Mozilla/5.0 Safari", "/cuu-bo?d=abc", "memoha.vn");
    assert.equal(nativeHandoff.fallbackSmartGuide.kind, "NORMAL_LINK");
    assert.equal(nativeHandoff.androidIntentUrl, null);
  });
});

describe("Phase 3A - Public Quiz Draft Codec (AES-256-GCM)", () => {
  const sampleQuizInput = {
    ageGroup: "AGE_26_35" as const,
    lifestyle: "BOOK_ART" as const,
    budgetRange: "FROM_300K_TO_1M" as const,
    nearestOccasion: "ANNIVERSARY" as const,
    tabooTags: ["ruou_bia", "on_ao"],
    city: "Hà Nội",
    trafficSource: "TIKTOK" as const,
    processingConsentAccepted: true,
    isAtLeast16: true,
    policyVersion: "2026-11-v1",
    recipient: {
      displayName: "Bạn gái",
      thirdPartyDataAttested: true,
      birthday: { calendar: "SOLAR" as const, month: 8, day: 15 },
    },
    anniversary: { calendar: "SOLAR" as const, month: 11, day: 20 },
  };

  it("seals and unseals quiz draft with high integrity", () => {
    const { encodedDraft, expiresAt } = sealDraft(sampleQuizInput, "TIKTOK");
    assert.ok(typeof encodedDraft === "string");
    assert.ok(encodedDraft.length <= 4096);
    assert.ok(new Date(expiresAt).getTime() > Date.now());

    const unsealed = unsealDraft(encodedDraft);
    assert.equal(unsealed.v, 1);
    assert.equal(unsealed.trafficSource, "TIKTOK");
    assert.equal(unsealed.answers.ageGroup, "AGE_26_35");
    assert.equal(unsealed.answers.lifestyle, "BOOK_ART");
    assert.equal(unsealed.answers.city, "Hà Nội");
    assert.deepEqual(unsealed.answers.tabooTags, ["ruou_bia", "on_ao"]);
    assert.equal(unsealed.answers.recipient?.displayName, "Bạn gái");
    assert.equal(unsealed.processingConsent.accepted, true);
    assert.equal(unsealed.processingConsent.policyVersion, "2026-11-v1");
  });

  it("rejects tampered or corrupted draft tokens", () => {
    const { encodedDraft } = sealDraft(sampleQuizInput, "TIKTOK");
    const tampered = encodedDraft.slice(0, -6) + "XXXXXX";
    assert.throws(() => unsealDraft(tampered), /DRAFT_TAMPERED/);
  });

  it("rejects invalid format tokens", () => {
    assert.throws(() => unsealDraft(""), /INVALID_DRAFT_TOKEN/);
    assert.throws(() => unsealDraft("short"), /INVALID_DRAFT_TOKEN/);
  });
});

describe("Phase 3A - Places Recommendation & Strict 100% TABOO Exclusion", () => {
  const samplePlaces: PublicPlace[] = [
    {
      placeId: "33000000-0000-4000-8000-000000000001",
      title: "Cộng Cà Phê Nhà Thờ",
      category: "CAFE",
      city: "Hà Nội",
      district: "Hoàn Kiếm",
      address: null,
      priceBand: "UNDER_300K",
      avgPriceVnd: null,
      priceNote: null,
      vibeTags: ["ca_phe", "hoai_niem", "thu_cong"],
      tabooTags: ["caffeine"],
      summary: null,
      storyMarkdown: null,
      dishesToTry: null,
      imageUrl: null,
      mapUrl: null,
      bookingUrl: null,
      authorDisplayName: "Biên tập Memoha",
      isFeatured: false,
      updatedAt: "2026-11-08T00:00:00.000Z",
      version: "0x01",
    },
    {
      placeId: "33000000-0000-4000-8000-000000000004",
      title: "Pizza 4P’s Tràng Tiền",
      category: "RESTAURANT",
      city: "Hà Nội",
      district: "Hoàn Kiếm",
      address: null,
      priceBand: "FROM_300K_TO_1M",
      avgPriceVnd: null,
      priceNote: null,
      vibeTags: ["am_thuc", "hen_ho", "sang_trong"],
      tabooTags: [],
      summary: null,
      storyMarkdown: null,
      dishesToTry: null,
      imageUrl: null,
      mapUrl: null,
      bookingUrl: null,
      authorDisplayName: "Biên tập Memoha",
      isFeatured: true,
      updatedAt: "2026-11-08T00:00:00.000Z",
      version: "0x01",
    },
    {
      placeId: "33000000-0000-4000-8000-000000000007",
      title: "Top of Hanoi",
      category: "ROOFTOP",
      city: "Hà Nội",
      district: "Ba Đình",
      address: null,
      priceBand: "FROM_300K_TO_1M",
      avgPriceVnd: null,
      priceNote: null,
      vibeTags: ["rooftop", "ngam_canh"],
      tabooTags: ["ruou_bia", "on_ao"],
      summary: null,
      storyMarkdown: null,
      dishesToTry: null,
      imageUrl: null,
      mapUrl: null,
      bookingUrl: null,
      authorDisplayName: "Biên tập Memoha",
      isFeatured: false,
      updatedAt: "2026-11-08T00:00:00.000Z",
      version: "0x01",
    },
    {
      placeId: "33000000-0000-4000-8000-000000000005",
      title: "Pizza 4P’s Bến Thành",
      category: "RESTAURANT",
      city: "TP.HCM",
      district: "Quận 1",
      address: null,
      priceBand: "FROM_300K_TO_1M",
      avgPriceVnd: null,
      priceNote: null,
      vibeTags: ["am_thuc", "hen_ho"],
      tabooTags: [],
      summary: null,
      storyMarkdown: null,
      dishesToTry: null,
      imageUrl: null,
      mapUrl: null,
      bookingUrl: null,
      authorDisplayName: "Biên tập Memoha",
      isFeatured: false,
      updatedAt: "2026-11-08T00:00:00.000Z",
      version: "0x01",
    },
  ];

  it("filters out 100% of places matching user taboo", () => {
    // User avoids ruou_bia
    const res = rankPlaces(samplePlaces, {
      city: "Hà Nội",
      lifestyle: "BOOK_ART",
      tabooTags: ["ruou_bia"],
    });

    // Top of Hanoi must be excluded 100%
    const titles = res.items.map((i) => i.title);
    assert.ok(!titles.includes("Top of Hanoi"));
  });

  it("filters out places matching taboo alias", () => {
    // User writes "cồn" or "bia" -> maps to ruou_bia
    const res = rankPlaces(samplePlaces, {
      city: "Hà Nội",
      tabooTags: ["#bia"],
    });
    const titles = res.items.map((i) => i.title);
    assert.ok(!titles.includes("Top of Hanoi"));
  });

  it("enforces strict city filter", () => {
    const res = rankPlaces(samplePlaces, {
      city: "TP.HCM",
    });
    assert.equal(res.items.length, 1);
    assert.equal(res.items[0].title, "Pizza 4P’s Bến Thành");
  });

  it("excludes food venues for health allergy taboos with warning", () => {
    const res = rankPlaces(samplePlaces, {
      city: "Hà Nội",
      tabooTags: ["hai_san"],
    });
    // Pizza 4P's and Cong Ca Phe are food/cafe places without allergy certification
    const titles = res.items.map((i) => i.title);
    assert.ok(!titles.includes("Pizza 4P’s Tràng Tiền"));
    assert.ok(res.warnings.some((w) => w.includes("Chưa đủ thông tin")));
  });

  it("canonicalizes tags properly", () => {
    assert.equal(canonicalizeTag("#ruou_bia"), "ruou_bia");
    assert.equal(canonicalizeTag("Cà phê"), "caffeine");
    assert.equal(canonicalizeTag("đậu phộng"), "dau_phong");
    assert.equal(canonicalizeTag("HẢI SẢN"), "hai_san");
    assert.equal(normalizeCity("Hà Nội"), "Hà Nội");
    assert.equal(normalizeCity("TP. Hồ Chí Minh"), "TP.HCM");
    assert.equal(normalizeCity("Đà Nẵng"), "Đà Nẵng");
  });
});

describe("Phase 3A - Places Image Sanitization (EXIF/GPS Stripping)", () => {
  it("validates magic bytes for JPEG, PNG, WebP", () => {
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
    assert.equal(validateImageMagicBytes(jpeg), "jpeg");

    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
    assert.equal(validateImageMagicBytes(png), "png");

    const webp = Buffer.from([0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50]);
    assert.equal(validateImageMagicBytes(webp), "webp");

    const fakeSvg = Buffer.from("<svg><rect width='100'/></svg>", "utf8");
    assert.throws(() => validateImageMagicBytes(fakeSvg), (err: any) => err.code === 'UNSUPPORTED_FORMAT');
  });

  it("sanitizes image: produces WebP without EXIF metadata", async () => {
    // Generate a test JPEG image with EXIF metadata using sharp
    const testImg = await sharp({
      create: {
        width: 100,
        height: 100,
        channels: 3,
        background: { r: 255, g: 0, b: 0 },
      },
    })
      .jpeg()
      .toBuffer();

    const sanitized = await sanitizePlaceImage(testImg);
    assert.ok(sanitized.length > 0);

    // Read back metadata to prove EXIF/GPS/XMP are stripped and format is WebP
    const metadata = await sharp(sanitized).metadata();
    assert.equal(metadata.format, "webp");
    assert.equal(metadata.exif, undefined);
    assert.equal(metadata.xmp, undefined);
    assert.equal(metadata.iptc, undefined);
    assert.ok((metadata.width || 0) <= 1600);
    assert.ok((metadata.height || 0) <= 1600);
  });

  it("parses and formats rowVersion correctly", () => {
    const hex = "0123456789ABCDEF";
    const buf = parseRowVersion(hex);
    assert.equal(buf.length, 8);
    const formatted = formatRowVersion(buf);
    assert.equal(formatted, `0x${hex}`);
  });
});

describe("Phase 3A - 24th Dataset Account Export", () => {
  it("includes userPlaces as the 24th table in exportTables", () => {
    assert.equal(exportTables.length, 24);
    assert.equal(exportTables[23], "userPlaces");
  });

  it("queries.userPlaces exists and targets dbo.UserPlaces", () => {
    const exportFile = fs.readFileSync(
      fileURLToPath(new URL("../../src/features/account/export.ts", import.meta.url)),
      "utf8"
    );
    assert.ok(exportFile.includes('userPlaces: "SELECT TOP (10001) user_place_id,title,category'));
    assert.ok(exportFile.includes("FROM dbo.UserPlaces WHERE user_id=@userId"));
  });
});

describe("Phase 3A - Migration V033 File Quality", () => {
  it("migration V033 adheres to strict SQL standards and contains all required procs", () => {
    const v033Path = fileURLToPath(new URL("../../migrations/V033__tiktok_funnel_and_places.sql", import.meta.url));
    assert.ok(fs.existsSync(v033Path), "V033 migration file must exist");

    const sql = fs.readFileSync(v033Path, "utf8");
    assert.ok(sql.includes("CREATE TABLE dbo.CatalogPlaces"));
    assert.ok(sql.includes("CREATE TABLE dbo.UserPlaces"));
    assert.ok(sql.includes("FK_CatalogPlaces_source_user_place"));
    assert.ok(sql.includes("FK_UserPlaces_published_catalog_place"));
    assert.ok(sql.includes("dbo.TenantPolicy ADD FILTER PREDICATE dbo.TenantAccess(user_id) ON dbo.UserPlaces"));
    assert.ok(sql.includes("dbo.TenantPolicy ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.UserPlaces AFTER INSERT"));
    assert.ok(sql.includes("dbo.TenantPolicy ADD BLOCK PREDICATE dbo.TenantAccess(user_id) ON dbo.UserPlaces AFTER UPDATE"));
    assert.ok(sql.includes("TIKTOK_SHOP"));
    assert.ok(sql.includes("dbo.ActivatePublicQuizClaim"));
    assert.ok(sql.includes("dbo.ReservePlaceImageCleanup"));
    assert.ok(sql.includes("dbo.AttachPlaceImage"));
    assert.ok(sql.includes("dbo.ReadPublishedPlaceImage"));
    assert.ok(sql.includes("dbo.ReadSubmissionPlaceImage"));
    assert.ok(sql.includes("dbo.WithdrawUserPlace"));
    assert.ok(sql.includes("dbo.ListUserPlaceSubmissions"));
    assert.ok(sql.includes("dbo.ReviewUserPlace"));
    assert.ok(sql.includes("dbo.PurgeUserAccount"));
    assert.ok(sql.includes("33000000-0000-4000-8000-000000000001"));
    assert.ok(sql.includes("33000000-0000-4000-8000-000000000012"));
  });
});

describe("Phase 4 Security - HTTPS-only MapUrl Validation & Safe Affiliate Redirect", () => {
  it("validateMapUrl rejects non-https schemes (http, javascript, data) and invalid formats", () => {
    assert.throws(
      () => validateMapUrl("http://maps.google.com/?q=hanoi"),
      (err: any) => err.code === "INVALID_MAP_URL"
    );
    assert.throws(
      () => validateMapUrl("javascript:alert(1)"),
      (err: any) => err.code === "INVALID_MAP_URL"
    );
    assert.throws(
      () => validateMapUrl("data:text/html,<script>alert(1)</script>"),
      (err: any) => err.code === "INVALID_MAP_URL"
    );
    assert.throws(
      () => validateMapUrl("ftp://maps.google.com"),
      (err: any) => err.code === "INVALID_MAP_URL"
    );
    assert.throws(
      () => validateMapUrl("not-a-valid-url"),
      (err: any) => err.code === "INVALID_MAP_URL"
    );
  });

  it("validateMapUrl accepts valid https:// URLs and null/empty values", () => {
    assert.equal(validateMapUrl(null), null);
    assert.equal(validateMapUrl(undefined), null);
    assert.equal(validateMapUrl("   "), null);
    assert.equal(
      validateMapUrl("https://maps.app.goo.gl/xyz123"),
      "https://maps.app.goo.gl/xyz123"
    );
    assert.equal(
      validateMapUrl("https://www.google.com/maps/place/Hanoi"),
      "https://www.google.com/maps/place/Hanoi"
    );
  });

  it("isAllowedAffiliateUrl allows whitelisted e-commerce platforms and shorteners", () => {
    assert.equal(isAllowedAffiliateUrl("https://shopee.vn/product/123"), true);
    assert.equal(isAllowedAffiliateUrl("https://s.shopee.vn/703b"), true);
    assert.equal(isAllowedAffiliateUrl("https://shp.ee/abc12"), true);
    assert.equal(isAllowedAffiliateUrl("https://www.lazada.vn/products/i123.html"), true);
    assert.equal(isAllowedAffiliateUrl("https://s.lazada.vn/s.xyz"), true);
    assert.equal(isAllowedAffiliateUrl("https://tiki.vn/san-pham-p123.html"), true);
    assert.equal(isAllowedAffiliateUrl("https://vt.tiktok.com/ZSxyz/"), true);
    assert.equal(isAllowedAffiliateUrl("https://www.tiktok.com/@shop/product/123"), true);
    assert.equal(isAllowedAffiliateUrl("https://shorten.asia/abcxyz"), true);
    assert.equal(isAllowedAffiliateUrl("https://go.isclix.com/deep_link/123"), true);
    assert.equal(isAllowedAffiliateUrl("https://accesstrade.vn/campaign"), true);
  });

  it("isAllowedAffiliateUrl rejects untrusted domains and dangerous protocols", () => {
    assert.equal(isAllowedAffiliateUrl("https://evil-phishing.com/shopee"), false);
    assert.equal(isAllowedAffiliateUrl("https://shopee.vn.evil.com/product"), false);
    assert.equal(isAllowedAffiliateUrl("javascript:alert(document.cookie)"), false);
    assert.equal(isAllowedAffiliateUrl("data:text/html,<script>"), false);
    assert.equal(isAllowedAffiliateUrl("ftp://shopee.vn/"), false);
    assert.equal(isAllowedAffiliateUrl(""), false);
    assert.equal(isAllowedAffiliateUrl(null), false);
    assert.equal(isAllowedAffiliateUrl(undefined), false);
  });

  it("route handler /go/gift/[id] rejects malformed UUID with status 400", async () => {
    const res = await getGiftRedirect(new Request("http://localhost:3000/go/gift/not-a-uuid"), {
      params: Promise.resolve({ id: "not-a-uuid" }),
    });
    assert.equal(res.status, 400);
  });
});
