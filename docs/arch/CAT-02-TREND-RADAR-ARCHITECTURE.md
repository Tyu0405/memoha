# NHA-76 — Trend Radar quality and automatic gift tags

**Architecture contract, 2026-11-07.** Source: [BA quality spec](/srv/openbot/Shared/specs/CAT-02-TREND-RADAR-QUALITY-SPEC.md), current [`ai-trend-engine.ts`](../../src/features/catalog/ai-trend-engine.ts), [`metadata-extractor.ts`](../../src/features/catalog/metadata-extractor.ts), [`match.ts`](../../src/features/recommendations/match.ts), and V029 draft schema. This file is inside `memoha` because the project's user-level AGENTS rule limits all new files to that tree; PM's requested Shared path is outside that allowed scope. This is a design handoff, not deployed behavior.

## 1. Quality pipeline in `ai-trend-engine.ts`

Use one typed `Candidate` adapter per authorized source. Fields: `platform`, `merchantId`, `shopName`, `officialEvidence`, `priceVnd`, `rating`, `deliveredSales`, `ratingCounts?`, `rawTitle`, `description`, `productUrl`, `imageUrl`, `affiliateUrl?`, `source`, `observedAt`. Do **not** infer `officialEvidence`, ratings or sales from title, URL slug, AI text, or a shop name containing “official”. Scraped DOM selectors and API field names in the BA spec are hints, not proven stable API contracts; each adapter must verify the live source shape and retain source provenance. The existing `CURATED_TREND_GIFTS` array lacks reliable badge/rating/sales/price, so it must not enter strict Trend Radar results or be labeled “trending”.

Run these stages in order; collect reject reason counts for admin diagnostics, not raw product data in logs:

1. **Input/source:** validate allowed `occasion`, `season`, `group`, `count` (10–20), `onlyMall`, and `priceRange`; fetch through `safeFetch` for external pages. Canonicalize and deduplicate product URL against draft and published catalog. Unknown price or non-VND price is rejected when a price filter is selected.
2. **Merchant:** map verified platform badge to tier 1 (`Shopee Mall`, `LazMall`, `Tiki Trading/Official`), verified authorized retailer to tier 2, otherwise tier 3. Reject known fake/blacklist shop names after Vietnamese accent-insensitive normalization. `onlyMall=true` admits tier 1 only; `false` admits tier 1 or tier 2 only, never tier 3. If badge data is absent, reject rather than guess. The BA spec states “only Tier 1” in one place and allows Tier 2 elsewhere; this rule resolves the toggle semantics while preserving default strictness.
3. **Social proof hard gate:** require numeric `rating` in [0,5] and nonnegative **completed** `deliveredSales` from source. If `priceVnd < 1,000,000`, require rating ≥4.7 and sales ≥100. If `priceVnd ≥1,000,000`, require rating ≥4.8 and sales ≥30 per BA §2.2. Missing `priceVnd`, rating, or sales is rejected. If both 5-star and low-star counts are available, require 5-star share ≥85% and 1–2-star share ≤3%; unavailable distribution is recorded as unknown, not asserted as passing. A count of reviews is not sales.
4. **Price band:** derive from integer VND price, never from promotional text: `<300000` → `UNDER_300K`; `300000..999999` → `FROM_300K_TO_1M`; `>=1000000` → `OVER_1M`. Filter against the requested band before AI and image mirroring.
5. **Title:** `sanitizeTitle(rawTitle)` as below. Keep `rawTitle` for review; if cleaned title has <10 visible characters, retain a bounded raw title and mark `MANUAL_TITLE_REVIEW` rather than silently publishing it. Do not mutate product/model/brand identifiers or sizes.
6. **Enrichment:** classify category/tags deterministically first; AI may propose a description but may not invent merchant badge, rating, sales, price, allergy facts, or tags outside the vocabulary. Mirror image only after the hard gates. Generate affiliate URL through the existing AccessTrade adapter; if unavailable, draft may remain for review but cannot be approved until the link is valid.
7. **Ranking:** among passing candidates, score `40*occasionMatch + 20*groupMatch + 10*seasonMatch + 10*ratingNormalized + 10*salesNormalized + 10*recencyNormalized`. Matches are 0/1. `ratingNormalized=clamp((rating-4.7)/0.3,0,1)`, `salesNormalized=clamp(log1p(deliveredSales)/log1p(1000),0,1)`, `recencyNormalized=clamp(1-ageDays/30,0,1)` from the source observation timestamp. Round once at the end to integer 0–100. Sort score descending, then `productUrl` ascending for deterministic ties. Hard gates cannot be offset by a high score. Preserve `qualityScore` and `qualityReasons` in response; cap persisted output to requested count. Inserting drafts must use a transaction with URL-key `UPDLOCK,HOLDLOCK` or a DB unique canonical URL key so parallel scans cannot create duplicates.

`sanitizeTitle` runs Unicode NFC, strips HTML/control/bidi characters, strips only **isolated** promotional tokens/clauses such as `[CHÍNH HÃNG]`, `[HOT SALE]`, `GIẢM SỐC`, `FREESHIP`, `#sale`, `#shopee`, and parenthesized `NHẬP MÃ <code> GIẢM <amount>`; removes emoji and repeated separators, collapses whitespace, trims, then caps at 255 characters without cutting a surrogate pair. Preserve useful quantities (`500g`, `100ml`), model numbers and product names; never apply broad `/hoa/` or `/son/` replacements to the title. Use anchored/bracket-aware regex and a bounded input of 500 characters, avoiding catastrophic backtracking. Golden fixture: `[CHÍNH HÃNG] Hộp Quà Trà Thảo Mộc (NHẬP MÃ ANTRA50 Giảm 50K) 🔥` → `Hộp Quà Trà Thảo Mộc`.

## 2. Draft quality columns and migration contract

Add a **new** migration after V029, e.g. `V030__catalog_draft_quality.sql`; never edit V029 after deployment. Add nullable `merchant_tier tinyint CHECK (1..3)`, `rating_score decimal(2,1) CHECK (0..5)`, `sales_count int CHECK (>=0)`, `price_vnd bigint CHECK (>=0)`, `price_range varchar(20) CHECK ('UNDER_300K','FROM_300K_TO_1M','OVER_1M')`, `raw_title nvarchar(500)`, `quality_score tinyint CHECK (0..100)`, and `quality_flags_json nvarchar(max) CHECK (ISJSON(...)=1)` to `dbo.CatalogGiftDrafts`. Existing drafts remain NULL for unverified quality; never backfill invented ratings/badges. Extend draft create/list/update serialization and review cards. Do not add RLS: V029 restricts this global table to `memoha_catalog`. `price_range` is derived by server from `price_vnd`; do not accept a client-supplied persisted band.

## 3. `enrichGift(title, desc)` taxonomy and matching

Use a versioned, deterministic vocabulary shared by Magic URL, Trend Radar, the RelativeTag picker, and recommendations. `normalizeTag` today only trims, lowercases, NFC-normalizes and collapses whitespace. Therefore `#gia_dung`, `gia_dung`, and `gia dụng` are **different**. Store/display a canonical `#slug` in both `CatalogGiftTags.tag_text` and `RelativeTags.tag_text`; their `normalized_tag` values must be produced by the **same** `normalizeTag` function. UI must offer canonical chips and optionally resolve legacy free-text synonyms at write/read time. Do not rewrite user-entered tags in DB without a reviewed migration. Exact matching can be guaranteed for canonical chips, not arbitrary free text; the requested “100%” is otherwise impossible with the current equality algorithm.

Vocabulary (at least 36 product categories). Each row gives category → evidence phrases → canonical LIKE → optional corresponding product TABOO. Match against normalized title with word/phrase boundaries; description supports a category only when title evidence is weak. A product may emit 1–4 distinct LIKE tags and 0–3 evidence-backed TABOO tags, max 8 total. Generic `#qua_tang`/`#qua_tang_tinh_te` and `#can_kiem_tra_so_thich` are **not** emitted as matching tags; uncertain classification returns empty tags and a `MANUAL_TAG_REVIEW` flag. This avoids false personalization.

| Category | Evidence phrases (examples) | LIKE | Product TABOO when applicable |
|---|---|---|---|
| Appliance | nồi chiên, máy hút bụi | `#gia_dung` | `#khong_thich_qua_gia_dung` |
| Cookware | chảo, nồi inox | `#nau_an` | `#khong_thich_qua_gia_dung` |
| Tableware | bát đĩa, bộ ấm chén | `#do_dung_ban_an` | — |
| Storage | hộp đựng, kệ | `#sap_xep_nha_cua` | — |
| Bedding | chăn, gối, ga | `#noi_that` | — |
| Tissue | khăn giấy, giấy ăn | `#khan_giay` | — |
| Cleaning | nước lau, bộ vệ sinh | `#don_dep` | — |
| Clothing | áo, váy, quần | `#thoi_trang` | `#khong_thich_thoi_trang` |
| Bag | túi xách, balo | `#phu_kien` | `#khong_thich_phu_kien` |
| Jewelry | vòng cổ, nhẫn bạc | `#trang_suc` | `#di_ung_kim_loai` only with stated material |
| Watch | đồng hồ đeo tay | `#dong_ho` | — |
| Footwear | giày, dép | `#giay_dep` | — |
| Scarf | khăn lụa, khăn choàng | `#khan_choang` | — |
| Skincare | serum, kem dưỡng | `#cham_soc_da` | `#di_ung_my_pham` |
| Cosmetics | son môi, phấn | `#my_pham` | `#di_ung_my_pham` |
| Fragrance | nước hoa, tinh dầu | `#huong_thom` | `#di_ung_huong_lieu` |
| Spa | máy massage, gói spa | `#thu_gian` | — |
| Tea | trà, trà thảo mộc | `#tra` | — |
| Coffee | cà phê, phin | `#ca_phe` | — |
| Nuts | hạt dinh dưỡng, hạnh nhân | `#hat_dinh_duong` | `#di_ung_hat` |
| Chocolate | socola, chocolate | `#socola` | `#nguoi_tieu_duong` only when sugar content evidenced |
| Sweets | bánh, kẹo, mứt | `#am_thuc` | `#nguoi_tieu_duong` only when sugar content evidenced |
| Savory food | đặc sản, đồ ăn | `#am_thuc` | `#di_ung_thuc_pham` only with ingredient evidence |
| Fruit | giỏ trái cây, hoa quả | `#trai_cay` | — |
| Flowers | bó hoa, hoa tươi | `#hoa_tuoi` | `#di_ung_phan_hoa` |
| Books | sách, tiểu thuyết | `#doc_sach` | — |
| Stationery | bút, sổ tay | `#van_phong_pham` | — |
| Art | tranh, màu vẽ | `#nghe_thuat` | — |
| Handicraft | gốm, đồ thủ công | `#thu_cong` | — |
| Toys | đồ chơi, mô hình | `#do_choi` | `#do_tuoi` when age restriction evidenced |
| Board game | cờ, board game | `#tro_choi` | — |
| Music | đàn, tai nghe nhạc | `#am_nhac` | — |
| Audio device | tai nghe, loa | `#am_thanh` | — |
| Phone accessory | ốp lưng, sạc | `#cong_nghe` | — |
| Camera | máy ảnh, ống kính | `#nhiep_anh` | — |
| Fitness | tạ, thảm yoga | `#the_thao` | — |
| Travel | vali, gối du lịch | `#du_lich` | — |
| Garden | cây cảnh, dụng cụ trồng | `#cay_canh` | — |
| Pet | đồ chơi thú cưng, bát ăn thú | `#thu_cung` | — |
| Health device | máy đo huyết áp | `#cham_soc_suc_khoe` | — |

Do not infer a person's diabetes/allergy from a gift. Product TABOO tags describe a **potential exclusion**; `recommendGifts` excludes only when the relative has independently saved the exact same TABOO tag. Avoid generic `#di_ung` because it can exclude unrelated products. Add parent LIKE tags such as `#gia_dung`, `#nau_an`, `#thoi_trang`, `#phu_kien`, `#thu_gian`, `#am_thuc` where specific categories imply them and capacity allows. Reject substring collisions: `hoa` in `nước hoa` is not fresh flowers; `son` in a brand/name is not lipstick; `bánh` in “bánh xe” is not food. Test via a golden corpus with positive and negative examples. Normalize aliases (e.g. `#lam_dep` → `#my_pham` only when the exact intended meaning is confirmed) at boundary, preserve legacy tags until a separately reviewed migration. `Khác` remains a neutral relative tag and is never used in catalog matching.

## 4. HTTP contract and handoff

Current live endpoint is `POST /api/admin/catalog-ai/trending` and uses `requireCatalogAdmin` plus `isAllowedMutationOrigin`. PM requested `POST /api/catalog/admin/trend-radar`; implement that path as a compatibility alias to the **same service** and guard, not a second scanner. UI should use the existing `/api/admin/catalog-ai/trending` path. Both accept the canonical body below; `onlyOfficial` is accepted as a deprecated alias for `onlyMall`, but reject if both are present with different values. Map old `300K_TO_1M` to canonical `FROM_300K_TO_1M` for compatibility; never accept mixed names in persisted data.

```json
{
  "occasion": "OCC_TET",
  "season": "Xuân",
  "group": "Gia đình",
  "count": 10,
  "onlyMall": true,
  "priceRange": "UNDER_300K"
}
```

`onlyMall` defaults `true`; `priceRange` omitted or `ALL` disables price filtering. Canonical enum is `ALL | UNDER_300K | FROM_300K_TO_1M | OVER_1M`. The PM's `300K_1M` and `ABOVE_1M`, and BA's `300K_TO_1M`, are input aliases only; normalize once at API boundary. Invalid types/ranges return 400 `{error:{code:"VALIDATION_ERROR",message}}`. Auth 401/403, upstream failure 502/504, rate limit 429. Success: 201 when requested count is created; 207 on partial results; 200 `{items:[],createdCount:0,failedCount:0,rejectedCounts:{...}}` when valid filters find none. Each draft item includes `draftId,title,rawTitle,titleReviewRequired,merchantTier,ratingScore,salesCount,priceVnd,priceRange,qualityScore,qualityReasons,tags,groups,sourceType,status`. These quality fields are server-only and nullable in older drafts, which UI labels “Chưa xác minh”. `rawTitle` is escaped plain text in a tooltip, never HTML.

**Dev 1:** own `src/features/catalog/**`, catalog API routes and V030 code only under PM path lock; build adapters, hard gates, sanitizer and shared tag vocabulary. Refactor Magic URL to call the same `enrichGift`; add request/response mapping and tests for 40-category corpus, boundaries, missing metadata, alias handling, deterministic ranking, concurrent duplicate URLs, and unchanged recommendation privacy behavior. Use parameterized SQL and `createCatalogPool` only.

**Dev 2:** own `src/components/catalog/**` and admin catalog page under PM path lock; toggle on by default, 4 price buttons, rating/sales/Mall badges, tooltip raw title, explicit unknown evidence and empty-result state. Render tag suggestions as editable canonical chips. Do not auto-save to `RelativeTags` or claim a medical condition. Show API errors from `error.message`.

**Deploy gate:** Apply V030 on main `memoha` DB before starting user-facing web; only `localhost:3000`, no auxiliary server/DB. Single writer owns migration/build/restart (current system atlas assigns Dev 2); verify `GET /api/health` returns HTTP 200 before handoff. SA has only authored this contract and has not migrated DB or tested the running app.
