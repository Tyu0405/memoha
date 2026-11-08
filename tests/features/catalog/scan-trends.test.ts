import { test } from "node:test";
import assert from "node:assert/strict";
import {
  analyzeTrendQuery,
  CURATED_PREMIUM_GIFTS,
  CURATED_TREND_GIFTS,
  OCCASION_DEFAULT_SEASON,
  inferSeasonFromOccasion,
  normalizeKeyword,
  normalizeOccasion,
  normalizeSeason,
  scanTrends,
  type TrendDeps,
} from "../../../src/features/catalog/ai-trend-engine.ts";
import { GIFT_PLACEHOLDER_IMAGE, enrichGift } from "../../../src/features/catalog/metadata-extractor.ts";
import { CATALOG_GROUPS, type CatalogGroup } from "../../../src/features/catalog/types.ts";

// AccessTrade /v1/datafeeds returns flat rows: no shop_info, seller, currency, rating or sales.
const datafeed = (shopName: string, merchant: string, id: number, price = 250000) => ({name: `Hộp quà trà thảo mộc ${id}`, desc: "Trà thảo mộc dưỡng nhan", url: `https://shopee.vn/product/${id}/${id}`,
  image: "https://cf.shopee.vn/file/live", price, shop_name: shopName, merchant, domain: "shopee.vn", aff_link: `https://go.isclix.com/${id}`});

function makeDeps(overrides: Partial<TrendDeps> & {live?: any[]} = {}) {
  const mirrored: string[] = [], created: any[] = [];
  const deps: TrendDeps = {
    fetchLive: async () => ({items: overrides.live ?? [], failures: 0}),
    find: async () => null,
    mirror: async url => { mirrored.push(url); return `/api/uploads/catalog/${mirrored.length}.webp`; },
    affiliate: async url => url,
    create: async input => { created.push(input); return {draftId: `draft-${created.length}`, ...input}; },
    discard: async () => undefined,
    ...overrides,
  };
  return {deps, mirrored, created};
}
const premiumByLink = new Map<string, any>(CURATED_PREMIUM_GIFTS.map(g => [g.link, g]));
const snapshotByLink = new Map<string, any>(CURATED_TREND_GIFTS.map(g => [g.link, g]));

test("season and occasion labels from the modal map to catalog values and inferSeasonFromOccasion maps default seasons", () => {
  assert.deepEqual(["Tất cả mùa", "Mùa Xuân", "Mùa Hạ", "Mùa Thu", "Mùa Đông", "Xuân", "Quanh năm", undefined].map(normalizeSeason), [undefined, "Xuân", "Hạ", "Thu", "Đông", "Xuân", undefined, undefined]);
  assert.deepEqual(["Tất cả dịp", "Quốc tế Phụ nữ 8/3", "Phụ nữ Việt Nam 20/10", "Valentine 14/2", "Giáng sinh", "Tết Nguyên Đán", "Tết Trung thu", "Nhà giáo Việt Nam 20/11", "Sinh nhật", "Kỷ niệm ngày cưới / yêu nhau", "OCC_TET"].map(normalizeOccasion),
    [undefined, "OCC_8_3", "OCC_20_10", "OCC_VALENTINE", "OCC_XMAS", "OCC_TET", "OCC_TRUNG_THU", "OCC_20_11", "OCC_BIRTHDAY", "OCC_ANNIVERSARY", "OCC_TET"]);
  assert.deepEqual(OCCASION_DEFAULT_SEASON, {
    OCC_TET: "Xuân",
    OCC_VALENTINE: "Xuân",
    OCC_8_3: "Xuân",
    OCC_TRUNG_THU: "Thu",
    OCC_20_10: "Thu",
    OCC_20_11: "Thu",
    OCC_XMAS: "Đông",
  });
  assert.equal(inferSeasonFromOccasion("Giáng sinh"), "Đông");
  assert.equal(inferSeasonFromOccasion("OCC_XMAS"), "Đông");
  assert.equal(inferSeasonFromOccasion("Tết Nguyên Đán"), "Xuân");
  assert.equal(inferSeasonFromOccasion("20/10"), "Thu");
  assert.equal(inferSeasonFromOccasion("Sinh nhật"), undefined);
  assert.equal(inferSeasonFromOccasion("OCC_ANNIVERSARY"), undefined);
});

test("scan returns drafts for every season, price range, mall mode and group selection", async () => {
  const seasons = [undefined, "Mùa Xuân", "Mùa Hạ", "Mùa Thu", "Mùa Đông"];
  const prices = ["ALL", "UNDER_300K", "FROM_300K_TO_1M", "OVER_1M"] as const;
  const groupSets: Array<{group?: CatalogGroup; groups?: CatalogGroup[]}> = [{}, {group: "Gia đình"}, {groups: ["Người thương", "Bạn thân"]}];
  for (const season of seasons) for (const priceRange of prices) for (const onlyOfficial of [true, false]) for (const sel of groupSets) {
    const label = JSON.stringify({season, priceRange, onlyOfficial, sel});
    const {deps} = makeDeps();
    const result = await scanTrends({count: 5, season, priceRange, onlyOfficial, ...sel}, deps);
    assert.equal(result.failedCount, 0, label);
    assert.ok(result.items.length > 0 && result.items.length <= 5, `${label} => ${result.items.length}`);
    assert.equal(result.createdCount, result.items.length, label);
    const wanted = sel.groups ?? (sel.group ? [sel.group] : []);
    for (const item of result.items) {
      const source = premiumByLink.get(item.originalUrl) ?? snapshotByLink.get(item.originalUrl);
      assert.ok(source, `${label}: unexpected ${item.originalUrl}`);
      if (season) assert.ok(item.seasonTag === season.replace("Mùa ", ""), label);
      if (priceRange !== "ALL") assert.equal(item.priceRange, priceRange, label);
      if (wanted.length) assert.ok(item.groups.some((g: CatalogGroup) => wanted.includes(g)), label);
      assert.ok(item.groups.every((g: CatalogGroup) => CATALOG_GROUPS.includes(g)), label);
    }
  }
});

test("occasion automatically infers default season even when conflicting season is passed", async () => {
  const {deps} = makeDeps();
  const xmasConflict = await scanTrends({count: 10, occasion: "Giáng sinh", season: "Mùa Hạ", onlyOfficial: true}, deps);
  assert.ok(xmasConflict.items.length > 0, "Xmas with conflicting summer season still returns winter/year-round Xmas gifts");
  for (const item of xmasConflict.items) {
    assert.equal(item.seasonTag, "Đông");
    assert.equal(item.occasionTag, "OCC_XMAS");
  }
  const valentine = await scanTrends({count: 20, occasion: "Valentine 14/2", onlyOfficial: false}, makeDeps().deps);
  assert.ok(valentine.items.length >= 3);
  for (const item of valentine.items) {
    assert.equal((premiumByLink.get(item.originalUrl) ?? snapshotByLink.get(item.originalUrl)).occasion, "OCC_VALENTINE");
    assert.equal(item.seasonTag, "Xuân");
  }
  const winter = await scanTrends({count: 20, season: "Mùa Đông", onlyOfficial: true}, makeDeps().deps);
  const winterRank = winter.items.map((item: any) => premiumByLink.get(item.originalUrl).season);
  assert.ok(winterRank.includes("Đông") && winterRank.includes("Quanh năm"), "year-round gifts fill the remainder");
  assert.ok(winterRank.lastIndexOf("Đông") < winterRank.indexOf("Quanh năm"), "exact season comes first");
});

test("keyword search filters and boosts matching gifts across occasions without conflict", async () => {
  assert.equal(normalizeKeyword("  Tai Nghe Đẹp  "), "tai nghe dep");
  const {deps: d1} = makeDeps();
  const headphonesXmas = await scanTrends({count: 10, occasion: "Giáng sinh", keyword: "tai nghe"}, d1);
  assert.ok(headphonesXmas.items.length >= 2, "keyword tai nghe + Giáng sinh returns headphones even if occasion is birthday/year-round");
  for (const item of headphonesXmas.items) {
    assert.match(item.title.toLocaleLowerCase("vi"), /tai nghe/);
    assert.equal(item.seasonTag, "Đông");
  }

  const {deps: d2} = makeDeps();
  const powerbank = await scanTrends({count: 10, occasion: "OCC_TET", keyword: "sạc dự phòng"}, d2);
  assert.ok(powerbank.items.length >= 1, "keyword sạc dự phòng + Tết returns powerbank");
  assert.match(powerbank.items[0].title.toLocaleLowerCase("vi"), /sạc dự phòng/);

  const {deps: d3} = makeDeps();
  const candle = await scanTrends({count: 10, occasion: "OCC_XMAS", keyword: "nến thơm"}, d3);
  assert.ok(candle.items.length >= 1, "keyword nến thơm + Giáng sinh returns scented candle");
  assert.match(candle.items[0].title.toLocaleLowerCase("vi"), /nến thơm/);
});

test("editorial gifts include realistic estimated priceVnd, rich description without boilerplate prefix, and real images", async () => {
  assert.ok(CURATED_PREMIUM_GIFTS.every(g => (g.image.startsWith("https://salt.tikicdn.com/") || g.image.startsWith("https://images.unsplash.com/")) && (g.image as string) !== GIFT_PLACEHOLDER_IMAGE));
  const {deps} = makeDeps();
  const under300k = await scanTrends({count: 3, priceRange: "UNDER_300K"}, deps);
  for (const item of under300k.items) {
    assert.equal(item.ratingScore, null);
    assert.equal(item.salesCount, null);
    assert.ok(item.priceVnd > 0 && item.priceVnd < 300000);
    assert.equal(item.priceRange, "UNDER_300K");
    assert.ok(!item.description.startsWith("Một gợi ý quà tặng"), `unexpected prefix in: ${item.description}`);
    assert.match(item.description, /^\[Chính hãng .+ • Phân khúc Dưới 300k\] /);
    assert.deepEqual(item.qualityReasons, ["EDITORIAL_UNVERIFIED"]);
  }
  const mid = await scanTrends({count: 2, priceRange: "FROM_300K_TO_1M"}, makeDeps().deps);
  assert.ok(mid.items.every((i: any) => i.priceVnd >= 300000 && i.priceVnd <= 1000000));
  const high = await scanTrends({count: 2, priceRange: "OVER_1M"}, makeDeps().deps);
  assert.ok(high.items.every((i: any) => i.priceVnd > 1000000));

  // enrichGift only uses fallback prefix when sourceDescription < 20 chars
  const shortDesc = enrichGift("Hộp quà nhỏ", "Ngắn");
  assert.match(shortDesc.description, /^Một gợi ý quà tặng chu đáo: Hộp quà nhỏ/);
  const longDesc = enrichGift("Hộp quà trà", "Bộ trà thảo mộc thiên nhiên thượng hạng bồi bổ sức khỏe cho cả gia đình.");
  assert.equal(longDesc.description, "Bộ trà thảo mộc thiên nhiên thượng hạng bồi bổ sức khỏe cho cả gia đình.");
});

test("flat AccessTrade datafeed rows pass when the mall filter is off and mall names are tier 1", async () => {
  const live = [datafeed("Coolmate Official Store", "shopee", 1), datafeed("", "lazada", 2), datafeed("giare01", "shopee", 3), {name: "x", url: "https://shopee.vn/p/9"}];
  const open = await scanTrends({count: 20, onlyOfficial: false, occasion: "Sinh nhật"}, makeDeps({live}).deps);
  const byUrl = (url: string) => open.items.find((item: any) => item.originalUrl === url);
  assert.equal(byUrl("https://shopee.vn/product/1/1")?.merchantTier, 1);
  assert.equal(byUrl("https://shopee.vn/product/2/2")?.merchantTier, 2, "campaign merchant name is used when shop_name is empty");
  assert.equal(byUrl("https://shopee.vn/product/3/3"), undefined, "blacklisted shop stays rejected");
  assert.equal(open.rejectedCounts.INVALID_SOURCE, 1);
  const mallOnly = await scanTrends({count: 20, onlyOfficial: true, occasion: "Sinh nhật"}, makeDeps({live}).deps);
  assert.ok(mallOnly.items.some((item: any) => item.originalUrl === "https://shopee.vn/product/1/1"));
  assert.ok(!mallOnly.items.some((item: any) => item.originalUrl === "https://shopee.vn/product/2/2"));
  const live1 = open.items.find((item: any) => item.source === "LIVE");
  assert.equal(live1?.ratingScore, null);
  assert.equal(live1?.priceRange, "UNDER_300K");
});

test("measured rating and sales still go through the original quality gate", async () => {
  const good = {...datafeed("Lazada Mall Shop", "lazada", 4, 900000), rating_score: 4.9, delivered_sales: 500, currency: "VND"};
  const weak = {...datafeed("Lazada Mall Shop", "lazada", 5, 900000), rating_score: 4.1, delivered_sales: 500, currency: "VND"};
  const result = await scanTrends({count: 20, occasion: "Sinh nhật"}, makeDeps({live: [good, weak]}).deps);
  assert.ok(result.items.some((item: any) => item.originalUrl === "https://shopee.vn/product/4/4" && item.ratingScore === 4.9));
  assert.ok(!result.items.some((item: any) => item.originalUrl === "https://shopee.vn/product/5/5"));
  assert.equal(result.rejectedCounts.LOW_SOCIAL_PROOF, 1);
});

test("real product images are mirrored to S3 and fall back to GIFT_PLACEHOLDER_IMAGE only when mirror fails", async () => {
  const {deps, mirrored} = makeDeps();
  const result = await scanTrends({count: 5}, deps);
  assert.equal(result.failedCount, 0);
  assert.ok(mirrored.every(url => (url.startsWith("https://salt.tikicdn.com/") || url.startsWith("https://images.unsplash.com/")) && url !== GIFT_PLACEHOLDER_IMAGE));
  const flakyMirrored: string[] = [];
  const flaky = makeDeps({
    mirror: async url => {
      flakyMirrored.push(url);
      if (url !== GIFT_PLACEHOLDER_IMAGE) throw new Error("network error");
      return "/api/uploads/catalog/fallback.webp";
    },
  });
  const second = await scanTrends({count: 3, onlyOfficial: false}, flaky.deps);
  assert.equal(second.failedCount, 0);
  assert.equal(second.items.length, 3);
  assert.ok(flakyMirrored.includes(GIFT_PLACEHOLDER_IMAGE));
});

test("already queued drafts are returned instead of an empty scan; closed ones are skipped", async () => {
  const queued = makeDeps({find: async url => ({kind: "DRAFT", draft: {draftId: `old-${url}`, originalUrl: url, groups: [], tags: []}})});
  const refreshed = await scanTrends({count: 4}, queued.deps);
  assert.equal(refreshed.createdCount, 0);
  assert.equal(refreshed.refreshedCount, 4);
  assert.equal(refreshed.items.length, 4);
  assert.ok(refreshed.items.every((item: any) => item.refreshed === true));
  assert.equal(queued.created.length, 0);

  const mixed = makeDeps({find: async url => url === [...premiumByLink.keys()].sort()[0] ? {kind: "DRAFT", draft: {draftId: "old"}} : null});
  const result = await scanTrends({count: 3}, mixed.deps);
  assert.equal(result.createdCount, 3, "new products are preferred over queued ones");
  assert.equal(result.refreshedCount, 0);

  const closed = await scanTrends({count: 4}, makeDeps({find: async () => ({kind: "CLOSED"})}).deps);
  assert.equal(closed.items.length, 0);
  assert.ok(closed.rejectedCounts.DUPLICATE > 0);
});

test("payload with groups array and no group is honoured and invalid groups or keyword are rejected", async () => {
  const {deps} = makeDeps();
  const result = await scanTrends({count: 10, groups: ["Trẻ em", "Thầy cô / Mentor"]}, deps);
  assert.ok(result.items.length > 0);
  assert.ok(result.items.every((item: any) => item.groups.some((g: string) => ["Trẻ em", "Thầy cô / Mentor"].includes(g))));
  await assert.rejects(scanTrends({groups: ["Không có"]}, makeDeps().deps), /Bộ lọc không hợp lệ/);
  await assert.rejects(scanTrends({groups: "Gia đình"}, makeDeps().deps), /Bộ lọc không hợp lệ/);
  await assert.rejects(scanTrends({keyword: "x".repeat(121)}, makeDeps().deps), /Bộ lọc không hợp lệ/);
  await assert.rejects(scanTrends({keyword: 123 as any}, makeDeps().deps), /Bộ lọc không hợp lệ/);
});

test("AI Trend Radar v2: analyzeTrendQuery accurately parses natural intent, recipients, occasions and synonyms", () => {
  // Case 1: "quà tặng cho mẹ thích dễ ngủ"
  const q1 = analyzeTrendQuery("quà tặng cho mẹ thích dễ ngủ");
  assert.equal(q1.hasProductIntent, true);
  assert.ok(q1.inferredGroups.includes("Gia đình"));
  assert.ok(q1.inferredGroups.includes("Người lớn tuổi"));
  assert.ok(q1.expandedTerms.some(t => t.includes("tra thao moc") || t.includes("nen thom") || t.includes("goi ngu")));

  // Case 2: "quà cho sếp thích cà phê dịp sinh nhật"
  const q2 = analyzeTrendQuery("quà cho sếp thích cà phê dịp sinh nhật");
  assert.equal(q2.inferredOccasion, "OCC_BIRTHDAY");
  assert.ok(q2.inferredGroups.includes("Sếp / Cấp trên"));
  assert.ok(q2.coreTerms.includes("ca phe"));

  // Case 3: Compound phrases preservation (bàn phím cơ, nấm linh chi, áo nam, mè đen)
  const q3 = analyzeTrendQuery("bàn phím cơ cao cấp");
  assert.ok(q3.coreTerms.includes("ban phim co"));

  const q4 = analyzeTrendQuery("nấm linh chi bồi bổ sức khỏe");
  assert.ok(q4.coreTerms.some(t => t.includes("nam linh chi")));

  // Case 4: Typo resilience
  const q5 = analyzeTrendQuery("tai nge bluetooth");
  assert.equal(q5.hasProductIntent, true);
});

test("AI Trend Radar v2: mode preview / previewOnly has zero DB writes, zero image mirror calls, and produces matchReasons", async () => {
  let mirrorCalls = 0;
  let createCalls = 0;
  let affiliateCalls = 0;

  const mockDeps = makeDeps({
    mirror: async url => {
      mirrorCalls++;
      return url;
    },
    create: async input => {
      createCalls++;
      return { draftId: "mock-draft", ...input };
    },
    affiliate: async url => {
      affiliateCalls++;
      return url;
    },
  });

  const previewResult = await scanTrends(
    {
      mode: "preview",
      count: 5,
      keyword: "nến thơm thư giãn",
      priceRange: "ALL",
      onlyMall: false,
    },
    mockDeps.deps
  );

  // Assert zero side-effects
  assert.equal(mirrorCalls, 0, "Preview mode must not mirror images to S3");
  assert.equal(createCalls, 0, "Preview mode must not write drafts to DB");
  assert.equal(affiliateCalls, 0, "Preview mode must not call affiliate converter");

  // Assert counts
  assert.equal(previewResult.createdCount, 0);
  assert.equal(previewResult.refreshedCount, 0);
  assert.equal(previewResult.failedCount, 0);
  assert.ok(previewResult.items.length > 0 && previewResult.items.length <= 5);

  // Assert item fields
  for (const item of previewResult.items) {
    assert.ok(typeof item.title === "string" && item.title.length > 0);
    assert.ok(typeof item.description === "string" && item.description.length > 0);
    assert.ok(typeof item.imageUrl === "string" && item.imageUrl.length > 0);
    assert.ok(typeof item.matchReason === "string" && item.matchReason.length > 0);
    assert.ok(item.matchReason.length <= 250);
    assert.ok(Number.isFinite(item.priceVnd) && item.priceVnd > 0);
    assert.ok(typeof item.qualityScore === "number" && item.qualityScore >= 0 && item.qualityScore <= 100);
    assert.equal(item.refreshed, false);
  }
});

test("AI Trend Radar v2: mode commit with selectedUrls only creates selected items", async () => {
  const createdUrls: string[] = [];
  const mockDeps = makeDeps({
    create: async input => {
      if (input.originalUrl) createdUrls.push(input.originalUrl);
      return { draftId: "draft-" + createdUrls.length, ...input };
    },
  });

  // First run preview to get candidate URLs
  const preview = await scanTrends({ mode: "preview", count: 4 }, mockDeps.deps);
  assert.ok(preview.items.length >= 2);

  const selectedUrls = [preview.items[0].originalUrl, preview.items[1].originalUrl];

  // Now run commit with selectedUrls
  const commitResult = await scanTrends(
    {
      mode: "commit",
      selectedUrls,
    },
    mockDeps.deps
  );

  assert.equal(commitResult.createdCount, 2);
  assert.equal(commitResult.items.length, 2);
  assert.deepEqual(createdUrls.sort(), selectedUrls.sort());
  assert.ok(commitResult.items.every((i: any) => selectedUrls.includes(i.originalUrl)));
});

test("AI Trend Radar v2: filterSuggestions computes valid countGain when results are constrained", async () => {
  const mockDeps = makeDeps();

  // Constrained by priceRange UNDER_300K and count 15
  const result = await scanTrends(
    {
      mode: "preview",
      count: 20,
      priceRange: "UNDER_300K",
      onlyMall: true,
      occasion: "Sinh nhật",
    },
    mockDeps.deps
  );

  if (result.items.length < 20 && result.filterSuggestions) {
    assert.ok(Array.isArray(result.filterSuggestions));
    for (const sugg of result.filterSuggestions) {
      assert.ok(["RELAX_PRICE", "INCLUDE_NON_MALL", "CLEAR_OCCASION"].includes(sugg.type));
      assert.ok(typeof sugg.label === "string" && sugg.label.length > 0);
      assert.ok(sugg.countGain > 0);
    }
  }
});


test("NHA-91 invariant: 100% of curated gifts have valid marketplace URL structure, unique IDs, and positive price_vnd", () => {
  const allGifts = [...CURATED_TREND_GIFTS, ...CURATED_PREMIUM_GIFTS];
  assert.ok(allGifts.length >= 125, "Both pools cover >= 125 gifts");

  const forbiddenIds = ["9998887776", "7778889991", "i1892019482"];
  const seenUrls = new Set<string>();
  const seenPlatformIds = new Set<string>();

  const pricesByBand = {
    UNDER_300K: new Set<number>(),
    FROM_300K_TO_1M: new Set<number>(),
    OVER_1M: new Set<number>(),
  };

  const occasions = new Set<string>();
  const tiers = new Set<number>();

  for (const gift of allGifts) {
    // 1. Structure check
    assert.ok(
      /-p\d+\.html/.test(gift.link) ||
        /\/product\/\d+\/\d+/.test(gift.link) ||
        /-i\.\d+\.\d+/.test(gift.link) ||
        /-i\d+\.html/.test(gift.link),
      `Invalid URL structure: ${gift.link}`
    );

    // 2. No forbidden fake/dead IDs
    for (const badId of forbiddenIds) {
      assert.ok(!gift.link.includes(badId), `Forbidden ID ${badId} found in link ${gift.link}`);
    }

    // 3. Uniqueness of URLs
    assert.ok(!seenUrls.has(gift.link), `Duplicate URL: ${gift.link}`);
    seenUrls.add(gift.link);

    // 4. Uniqueness of (platform, productId)
    let pid: string | null = null;
    let plat = "other";
    if (gift.link.includes("tiki.vn")) {
      plat = "tiki";
      const m = gift.link.match(/-p(\d+)\.html/);
      if (m) pid = m[1];
    } else if (gift.link.includes("shopee.vn")) {
      plat = "shopee";
      const m = gift.link.match(/\/product\/\d+\/(\d+)/);
      if (m) pid = m[1];
    } else if (gift.link.includes("lazada.vn")) {
      plat = "lazada";
      const m = gift.link.match(/-i(\d+)\.html/);
      if (m) pid = m[1];
    }
    assert.ok(pid, `Could not extract product ID from ${gift.link}`);
    const key = `${plat}:${pid}`;
    assert.ok(!seenPlatformIds.has(key), `Duplicate platform:productId: ${key}`);
    seenPlatformIds.add(key);

    // 5. Positive integer price_vnd and band distribution
    assert.ok(Number.isInteger(gift.price_vnd) && gift.price_vnd > 0, `Invalid price_vnd in ${gift.name}`);
    if (gift.price_vnd < 300000) pricesByBand.UNDER_300K.add(gift.price_vnd);
    else if (gift.price_vnd <= 1000000) pricesByBand.FROM_300K_TO_1M.add(gift.price_vnd);
    else pricesByBand.OVER_1M.add(gift.price_vnd);

    // 6. Occasion and tier coverage
    if (gift.occasion) occasions.add(gift.occasion);
    tiers.add(gift.merchant_tier);
  }

  // Each price band must have >= 5 distinct prices
  assert.ok(pricesByBand.UNDER_300K.size >= 5, `UNDER_300K has ${pricesByBand.UNDER_300K.size} distinct prices (expected >= 5)`);
  assert.ok(pricesByBand.FROM_300K_TO_1M.size >= 5, `FROM_300K_TO_1M has ${pricesByBand.FROM_300K_TO_1M.size} distinct prices (expected >= 5)`);
  assert.ok(pricesByBand.OVER_1M.size >= 5, `OVER_1M has ${pricesByBand.OVER_1M.size} distinct prices (expected >= 5)`);

  // All 12 occasions covered
  const requiredOccasions = [
    "OCC_TET", "OCC_VALENTINE", "OCC_8_3", "OCC_20_10", "OCC_TRUNG_THU", "OCC_XMAS",
    "OCC_20_11", "OCC_1_6", "OCC_BIRTHDAY", "OCC_ANNIVERSARY", "OCC_HOUSEWARMING", "OCC_GRADUATION"
  ];
  for (const occ of requiredOccasions) {
    assert.ok(occasions.has(occ), `Missing occasion ${occ} in curated gifts`);
  }

  // Both tiers 1 and 2 covered
  assert.ok(tiers.has(1), "Missing merchant_tier 1");
  assert.ok(tiers.has(2), "Missing merchant_tier 2");
});

test("NHA-91 invariant: scanTrends dynamically passes keyword and safePage to deps.fetchLive", async () => {
  let passedParams: { keyword?: string; page?: number } | undefined;
  const mockDeps = makeDeps({
    fetchLive: async (params?: { keyword?: string; page?: number }) => {
      passedParams = params;
      return { items: [], failures: 0 };
    },
  });

  await scanTrends({ count: 5, keyword: "quà sinh nhật cho bạn thân", page: 3 }, mockDeps.deps);
  assert.ok(passedParams);
  assert.equal(passedParams.page, 3);
  assert.ok(typeof passedParams.keyword === "string" && passedParams.keyword.length > 0);

  // Safe fallback to page 1 for missing/invalid page
  await scanTrends({ count: 5, keyword: "cà phê ngon", page: -2 }, mockDeps.deps);
  assert.ok(passedParams);
  assert.equal(passedParams.page, 1);
});
