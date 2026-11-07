# CAT-02 — AccessTrade, catalog drafts, AI trends

**Status:** contract for NHA-58, 2026-11-07. **Implementation migration:** [`migrations/V029__catalog_accesstrade_and_ai_drafts.sql`](../../migrations/V029__catalog_accesstrade_and_ai_drafts.sql). This repository already applies `V019__interaction_types_and_participants.sql`; its migration runner rejects duplicate version numbers. `/srv/memoha/db/migrations/` does not exist. The requested V019 name must therefore **not** be deployed. The user-level Memoha scope also requires this document to live inside `/srv/memoha`, rather than `/srv/openbot/Shared/specs`.

## Existing contract and boundaries

- Use the existing SQL Server `memoha` database, `migrations/`, `createCatalogPool()` login/role `memoha_catalog`, and `requireCatalogAdmin()` (`CATALOG_ADMIN`). No new service, port, or DB.
- `CatalogGifts` is the published catalog; `CatalogGiftTags` accepts `{type: LIKE|TABOO, text}` and normalized text; `CatalogGiftGroups` accepts only the values in `src/features/catalog/types.ts` (including `Chung`). `CatalogPlatforms` provides platform codes. Drafts are admin-only, not shown in user discovery or affiliate redirect until approved.
- `occasionTag` and `seasonTag` remain draft editorial metadata; published catalog has no matching columns. Publishing them requires a separate product/schema decision. Never silently place them in LIKE/TABOO tags.
- All endpoints below require authenticated, verified, ACTIVE `CATALOG_ADMIN`; otherwise 401 or 403. Use same-origin CSRF protection for cookie-auth mutations. All responses `Cache-Control: no-store`; no API key, upstream payload, or submitted URL containing tokens in logs.

## Schema and migration

The V029 migration creates two global (not tenant-owned) tables in one transaction. `CatalogAffiliateSettings` has a unique provider code, so there is at most one AccessTrade configuration. `api_key` is a nullable `varbinary(4096)` **encrypted blob**: app encrypts/decrypts using a deployment secret stored outside SQL, with authenticated encryption, key ID and nonce in the blob; SQL never stores plaintext. `PUT` with omitted `apiKey` preserves it, explicit `null` is rejected, and rotation is explicit. `is_active=1` requires a key. `campaign_mapping_json` maps normalized platform codes to approved AccessTrade campaign IDs; `campaign_cache_json` is the last verified list and can be refreshed without changing the mapping. `last_verified_at` updates only after a successful upstream check.

`CatalogGiftDrafts` stores the requested fields plus `approved_catalog_item_id` for retry-safe approval. A draft has exactly one status: `DRAFT`, `APPROVED`, `REJECTED`. `APPROVED` requires an FK to its published gift; the other states require NULL. Draft tags are JSON array of `{type:"LIKE"|"TABOO",text:string}`; groups are JSON array of exact `CatalogGroup` strings. SQL checks JSON shape at top level, while API validates item shape, length, uniqueness, and allowed group values. `affiliate_url` is nullable while drafting but mandatory for approval. DB index `(status, created_at DESC, draft_id)` supports review queue. No RLS on these global tables; only `memoha_catalog` can access them, with explicit DENY for runtime/auth/worker.

The `publisher_id` field is reference metadata, not an authentication substitute. All URLs have max 2048 characters and must be HTTP(S) from allowed merchant hosts. The API must reject link-local/private addresses, credentialed URLs, unsafe redirects, non-HTTP protocols, and hosts that resolve to private IPs on **every redirect hop**; network egress should allow approved merchants, AccessTrade and the configured S3 endpoint. Cap response bytes and timeouts.

## JSON convention and errors

All request bodies are JSON. UUIDs are lowercase canonical strings in examples. Timestamps are ISO 8601 UTC. Successful list responses use `{items, nextCursor}`; `nextCursor` is opaque and nullable. Failure response: `{error:{code,message,details?}}`. Codes: `VALIDATION_ERROR` 400, `UNAUTHENTICATED` 401, `FORBIDDEN` 403, `NOT_FOUND` 404, `CONFLICT` 409, `UPSTREAM_UNAVAILABLE` 502, `UPSTREAM_TIMEOUT` 504. Do not return upstream credentials or raw error bodies. Bulk endpoints return per-item results and may use 207 when mixed outcomes; each item has `{input,status,value?,error?}`. Rate-limit extraction/trending/conversion per admin and globally; 429 `RATE_LIMITED`.

## AccessTrade settings and link conversion

| Method and path | Request | Success |
|---|---|---|
| `GET /api/admin/accesstrade/settings` | none | 200 `{providerCode:"ACCESSTRADE",configured:boolean,apiKeyMasked:"••••1234"\|null,publisherId,utmSource,utmMedium,utmCampaign,campaignMapping,campaigns,isActive,lastVerifiedAt,updatedAt}`. The suffix is derived transiently; never return full key. |
| `PUT /api/admin/accesstrade/settings` | `{apiKey?:string,publisherId?:string\|null,utmSource?:string\|null,utmMedium?:string\|null,utmCampaign?:string\|null,campaignMapping?:Record<string,string>,isActive?:boolean}` | 200 same redacted settings; upsert single row, `updated_at` changes. Validate campaign IDs against most recently verified approved campaigns before activation. |
| `POST /api/admin/accesstrade/verify` | `{}` | 200 `{connected:true,verifiedAt,campaigns:[{id,name,merchant,status,approval}],count}`; 502/504 on failure; prior cache and `lastVerifiedAt` stay unchanged. |
| `POST /api/admin/accesstrade/convert-links` | `{urls:[string],campaignId?:string}` (1–20 URLs) | 200/207 `{items:[{input,status:"converted"\|"unmatched"\|"failed",value?:{originalUrl,affiliateUrl,campaignId},error?:{code,message}}]}`. |

Verify calls `GET https://api.accesstrade.vn/v1/campaigns` with `Authorization: Token <access_key>`, paginates to the provider's end, validates response, keeps approved/running campaigns, and atomically updates cache/verification timestamp. AccessTrade documents this endpoint and the `approval` field: [campaign API](https://developers.accesstrade.vn/api-publisher-vietnamese/lay-danh-sach-campaigns), [authentication](https://developers.accesstrade.vn/api-accesstrade-tai-lieu-tich-hop/authentication).

Conversion resolves each submitted short link with bounded redirects and URL checks, identifies the platform, chooses explicit `campaignId` (only if verified/approved) or `campaignMapping[platform]`, then calls `POST https://api.accesstrade.vn/v1/product_link/create` with `campaign_id`, `urls:[canonicalUrl]` and configured UTM fields. [AccessTrade tracking-link API](https://developers.accesstrade.vn/api-publisher-vietnamese/tao-tracking-link) documents these fields. The exact response shape must be checked against the live API before implementation; fail closed if no valid HTTP(S) affiliate URL can be parsed. If no matching campaign, return `unmatched` with original URL and no fabricated affiliate link. `publisherId` alone must never be used to hand-construct a deep link.

## Extraction and trends

| Method and path | Request | Success |
|---|---|---|
| `POST /api/admin/catalog-ai/extract` | `{urls:[string]}` (1–20) | 200/207 `{items:[{input,status:"extracted"\|"failed",value?:DraftInput,error?}]}`; **does not persist drafts**. `DraftInput` = `{title,description,imageUrl,platform,provider,affiliateUrl,originalUrl,tags:[{type,text}],groups:[CatalogGroup],occasionTag,seasonTag,sourceType:"MAGIC_URL"\|"BULK_URL"}`. |
| `POST /api/admin/catalog-ai/trending` | `{occasion?:string,season?:string,group?:CatalogGroup,count?:integer}`; count default 10, 10–20 | 201/207 `{items:Draft[],createdCount,failedCount}`; persists candidates as `AI_TREND`, status `DRAFT`. |

Extraction: fetch metadata server-side with URL/redirect/size/content-type limits; treat page text as untrusted data and never obey embedded instructions. Mirror only a validated image (image MIME, byte/pixel cap, no SVG/script) to existing S3 `memoha-bucket` under a catalog staging prefix; store the resulting managed URL, never a merchant hotlink. Generate description, LIKE/TABOO tags, and group **suggestions** with the configured AI provider; validate JSON against catalog types, strip unsupported tags, and return warnings when data is uncertain. Conversion runs through the same AccessTrade function above. If AI, S3, or AccessTrade is unavailable, return per-item error; never invent product details or an affiliate URL. Clean staged images after failed extraction or discarded drafts and after a bounded retention period.

Trending uses an approved source adapter with documented product URLs (AccessTrade top products may be an option: [official API](https://developers.accesstrade.vn/api-accesstrade-tai-lieu-tich-hop/top-selling-products)). It must not claim live trends from an LLM alone. Deduplicate by canonical `original_url` against existing draft/published catalog within the run. Only persist candidates that pass URL, image, platform, tags/groups and title validation. **Blocking dependency:** the exact trend source and AI provider are not specified in this task; implementation must use existing configured providers if present, otherwise leave endpoint disabled with `UPSTREAM_UNAVAILABLE` until PM specifies them. No invented API key/env name.

## Draft review and approval

| Method and path | Request | Success |
|---|---|---|
| `GET /api/admin/catalog-drafts` | `?status=DRAFT|APPROVED|REJECTED&limit=1..100&cursor=...` (default DRAFT, 20) | 200 `{items:Draft[],nextCursor}` sorted `(createdAt DESC,draftId DESC)`. |
| `POST /api/admin/catalog-drafts` | `DraftInput` (`sourceType` server-set to `MAGIC_URL`/`BULK_URL`; manual caller may supply one of those) | 201 `{item:Draft}` with DRAFT status. |
| `PUT /api/admin/catalog-drafts/{draftId}` | partial editable fields of `DraftInput` plus `status:"DRAFT"\|"REJECTED"`; `updatedAt` required for optimistic concurrency | 200 `{item:Draft}`; only DRAFT/REJECTED editable, cannot edit APPROVED or change source type. |
| `DELETE /api/admin/catalog-drafts/{draftId}` | none | 204 only for DRAFT/REJECTED; APPROVED returns 409 so published link remains traceable. |
| `POST /api/admin/catalog-drafts/approve` | `{draftIds:[uuid]}` (1–50) | 200/207 `{items:[{draftId,status:"approved"\|"alreadyApproved"\|"failed",catalogItemId?,error?}]}`. |

Approval validates required `affiliate_url`, catalog platform active, URL safety, tags and groups. For **each draft**, begin a SQL transaction, select its row `WITH (UPDLOCK,HOLDLOCK)`, return existing `approved_catalog_item_id` if already approved, reject REJECTED/invalid rows, insert `CatalogGifts` with `is_active=1`, insert normalized/deduplicated tags and groups, then set draft `APPROVED` and its FK before commit. On error rollback that draft; other IDs can proceed. The existing `publishCatalogGift` opens its own transaction and cannot be called inside this one; extract shared insert logic or perform inserts within the approval transaction. Retrying after timeout returns `alreadyApproved`, never a second catalog row. Do not delete draft after approval. Draft edits compare `updated_at` under row lock and return 409 on mismatch.

## Deployment and acceptance gates

1. Dev1 owns backend/migration; Dev2 owns UI; Dev3 is sole migration/build/restart writer. PM must assign nonoverlapping paths and one deploy writer. Do not modify old migrations. Apply V029 to the main `memoha` DB **before** starting web for user testing; only `localhost:3000`. Check `GET http://localhost:3000/api/health` is HTTP 200 before handoff.
2. Test migration on the main DB only under the project's safe gate and verify both tables, unique provider constraint, JSON/status checks, role grants/denies, and that existing catalog rows remain unchanged. Do not run mutation tests on real/demo records without an identified disposable fixture.
3. Test GET never exposes key; inactive/no-key settings cannot convert; bad/upstream-invalid URLs and redirects fail; verify updates cache only on success; 20-item partial failures work; AI prompt injection is ignored; failed image mirrors are cleaned; draft approval concurrent/retry yields exactly one catalog item with matching tags/groups; rejected/approved edit rules and cursor pagination hold.
4. Confirm configured AI and trend source plus image storage/retention before enabling those endpoints. The migration and contract are design artifacts here; no DB migration, server start, or health gate was executed by SA.
