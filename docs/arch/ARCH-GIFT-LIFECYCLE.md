# ARCH-GIFT-LIFECYCLE — GIFT-01

**Status:** Technical contract for implementation, fully synchronized with `SPEC-GIFT-LIFECYCLE.md` v1.3 (26 ACs), `DESIGN-GIFT-LIFECYCLE.md` v1.2, and `TASK-GIFT-LIFECYCLE.md`. Three PO decisions on Linear `NHA-16` are officially locked: (1) Gifted historical items/deliveries are strictly archived/hidden (`is_archived = 1`, `archived_at`), never hard-deleted; (2) Size/brand/drink attributes use one generic tag `Khác` in `RelativeTags` with no separate columns or distinct discrete values stored; (3) Soft prompt is strictly in-app only on `/gifts` and `/events` (no external push, email, or SMS).

## 1. Existing system and compatibility boundary

The application uses SQL Server, Next.js route handlers, `withUserContext(userId, tx)`, and `dbo.TenantPolicy`. V009 `dbo.UserGifts` currently stores one recipient, one status and at most one event per row. V012 adds nullable `event_id` and a composite FK to `(user_id,event_id,relative_id)` in `EventParticipants`. Existing statuses are `IDEA | ORDERED | READY | GIVEN`.

Current consumers include `GET/POST /api/gifts`, `PATCH /api/gifts/{id}`, `/api/events` (event cards include gifts), `/gifts?eventId=...`, `/home` (gift badges), event unlink (`PATCH {eventId:null}`), and account JSON/CSV export. Preserve these public routes and legacy response fields during migration. The new model is authoritative; legacy routes adapt one delivery at a time. `eventId` remains a supported single-event filter and deep link for EVT-05/06/07 and Home; it does not imply a single event per Gift Item.

## 2. Canonical model

Use additive SQL Server tables, GUID identifiers, `user_id varchar(36)`, UTC `datetime2(3)` timestamps, and `date` for calendar dates. Every tenant-owned table has `user_id`, RLS filter and block predicates through `TenantPolicy`, and composite owner FKs. No cascade may cross from event/relative deletion into gift content/history.

```text
GiftItems 1 ── * GiftDeliveries * ── 1 Relatives
GiftDeliveries 1 ── * GiftDeliveryEvents * ── 1 SchedulesEvents
GiftDeliveryEvents 1 ── 0..1 GiftFollowups (unique per delivery/event/occurrence)
```

| Table | Contract fields and constraints |
|---|---|
| `GiftItems` | `gift_id uniqueidentifier PK`; `user_id`; nullable `catalog_item_id`; `gift_name_snapshot nvarchar(255) NOT NULL`; `direct_product_url nvarchar(2048) NULL`; `target_occasion nvarchar(255) NULL`; `notes nvarchar(1000) NULL`; `category_snapshot nvarchar(128) NULL`; `is_archived bit NOT NULL DEFAULT 0`; `archived_at datetime2(3) NULL`; `created_at`, `updated_at`. Composite `UNIQUE(user_id,gift_id)`. FK catalog item uses `ON DELETE SET NULL`; catalog title/category are snapshotted so catalog edits/deactivation do not rewrite history. Require title or URL; enforce title ≤255 and URL ≤2048 in API and CHECK where expressible. Items with GIFTED history are archived (`is_archived=1`), never hard-deleted. |
| `GiftDeliveries` | `delivery_id uniqueidentifier PK`; `user_id`; `gift_id`; `relative_id`; `recipient_name_snapshot nvarchar(255) NOT NULL`; `status varchar(16)` CHECK `IDEA,PREPARING,ORDERED,GIFTED,CANCELLED`; `given_at date NULL`; `reaction varchar(16) NULL` CHECK `LOVED,NEUTRAL,UNUSED`; `reaction_note nvarchar(1000) NULL`; `legacy_import bit NOT NULL DEFAULT 0`; `is_archived bit NOT NULL DEFAULT 0`; `archived_at datetime2(3) NULL`; timestamps. `UNIQUE(user_id,delivery_id)`; FK `(user_id,gift_id)`→GiftItems and `(user_id,relative_id)`→Relatives, both `NO ACTION`. New API transitions to `GIFTED` require `given_at` and `reaction`; imported legacy `GIFTED` rows may retain null reaction (and a null `given_at` if the source was null) with `legacy_import=1`. A CHECK enforces required fields when `status=GIFTED AND legacy_import=0`; non-GIFTED rows have `given_at` and `reaction` null. Deliveries with GIFTED history are archived (`is_archived=1`), never hard-deleted. |
| `GiftDeliveryEvents` | `user_id`; `delivery_id`; `event_id`; `created_at`; PK/unique `(user_id,delivery_id,event_id)`. FKs `(user_id,delivery_id)`→GiftDeliveries and `(user_id,event_id,relative_id)` cannot be enforced without duplicating recipient ID. Therefore persist `relative_id` in this association and use FK `(user_id,event_id,relative_id)`→EventParticipants plus FK `(user_id,delivery_id)`; an API transaction also verifies the delivery's relative matches the association relative. Unique `(user_id,delivery_id,event_id)`. All FKs `NO ACTION`. |
| `GiftFollowups` | `user_id`; `delivery_id`; `event_id`; `occurrence_date date`; `snooze_until datetime2(3) NULL`; `resolved_at datetime2(3) NULL`; `updated_at`; unique `(user_id,delivery_id,event_id,occurrence_date)`. FK to the same delivery-event link (including `relative_id` if required by chosen composite key). One row is the idempotency key for one delivery/event occurrence. |

For stronger database enforcement that event recipient equals delivery recipient, define `GiftDeliveryEvents(user_id,delivery_id,relative_id,event_id)` with FK `(user_id,delivery_id,relative_id)` to a unique key on `GiftDeliveries` and FK `(user_id,event_id,relative_id)` to `EventParticipants`. This is the required form; add `UNIQUE(user_id,delivery_id,relative_id)` on deliveries. Do not rely on application-only validation for this invariant.

### Indexes

- `GiftItems(user_id, is_archived, updated_at DESC, gift_id DESC)` for active/archive wishlist pages.
- `GiftDeliveries(user_id, relative_id, is_archived, status, created_at DESC, delivery_id DESC) INCLUDE(gift_id,given_at,reaction)` for recipient lists, history, and duplicate detection.
- `GiftDeliveryEvents(user_id,event_id,delivery_id)` and `(user_id,delivery_id,event_id)` for event cards and unlink.
- `GiftDeliveries(user_id,gift_id,relative_id)` for per-delivery expansion and FK support.
- `GiftFollowups(user_id, resolved_at, snooze_until, occurrence_date)` for bounded due-prompt queries; the unique key above prevents duplicate prompts.

Keep the existing useful `UserGifts` indexes during the compatibility window. Validate index sizes and query plans against production-like cardinality before adding further indexes.

## 3. V015 additive migration and data preservation

Create `V015__gift_lifecycle.sql`; do not rewrite V009/V012 or any applied migration. Since old application instances write the old table shape, deploy with a short gift-write maintenance gate (or an explicitly tested dual-write bridge), then run one transaction per migration chunk with row-count and reconciliation checks.

1. Create the four tables, constraints, indexes and RLS predicates. Grant `memoha_runtime` only required CRUD; `memoha_auth`/`memoha_worker` remain denied gift access unless a specific reviewed operation requires it. Apply the same policy to every new tenant table. Additionally, add additive audit columns to the shared catalog: `ALTER TABLE dbo.CatalogGifts ADD created_by varchar(36) NULL, updated_by varchar(36) NULL;` (allowing admin attribution without table rewrite or schema break).
   Add `Relatives.is_hidden bit NOT NULL DEFAULT 0` and `deleted_at datetime2(3) NULL` with a consistency CHECK. `GiftDeliveries.recipient_name_snapshot nvarchar(255) NOT NULL` stores the name at assignment time.
2. For each legacy `UserGifts` row, insert one `GiftItems` row retaining `gift_id` as the item ID, catalog ID, name snapshot, URL, target occasion and timestamps; insert one `GiftDeliveries` row with `delivery_id = UserGifts.gift_id`, original relative ID/timestamps and `recipient_name_snapshot = Relatives.full_name`; map status `IDEA→IDEA`, `ORDERED→ORDERED`, `READY→PREPARING`, `GIVEN→GIFTED`; preserve `given_at` and `reaction_note`, set `legacy_import=1`. Existing rows have no reaction, so keep imported reaction null (and preserve a possibly null `given_at`); do not invent a reaction or date. If `event_id IS NOT NULL`, insert one `GiftDeliveryEvents` row only after verifying the matching `EventParticipants` composite exists. A violation aborts migration and is reported for repair; never silently drop the event link.
3. Use deterministic mapping or a staging map keyed by `(user_id,old gift_id)` so retries are idempotent. Reconcile exact row counts for items, deliveries and non-null event links; compare all legacy fields and tenant IDs before cutover.
4. Retain `UserGifts` unchanged as a read-only rollback snapshot for the agreed retention window. New code writes canonical tables only. Old route contracts remain available via adapters, not by independently mutating the legacy table. After release stability and verified exports, a separate approved migration may retire the snapshot.

**Deletion integration (PO chốt):** V015 replaces affected V010/V011/V014/V016 procedures with `CREATE OR ALTER`. `DeleteRelative` soft-hides the Relative when **any** delivery or legacy `UserGifts` row still points to it, including archived gifts; only when neither table references it does the proc hard-delete child-first. FK remains `NO ACTION`; no `SET NULL` path is needed. Whole-account self/admin purge deletes all gift data child-first, including `GIFTED`. `DeleteEvent` removes only its followups/event links and leaves item/delivery/history intact. See `ARCH-GIFT-V015-DDL.md` §3 and the privacy draft. Use user-scoped predicates in addition to RLS.

**Read/write contract for hidden relatives:** `DELETE /api/relatives/{id}` returns `{status:"HIDDEN"|"DELETED"}`. Normal relative list/detail/search, relationship group counts, recommendations, Home/dashboard and reminder candidate selection exclude `is_hidden=1`; direct relative detail returns 404. Gift history for the same owner still shows the recipient snapshot and may resolve the retained relative FK internally, without exposing unrelated profile fields. Account export includes hidden relatives and their gift records. New gifts, notes, event participation and recipient updates require `is_hidden=0` checked under the same parent lock as the write. Existing records stay intact when the relative is hidden. API reads remain tenant scoped; `is_hidden` never weakens RLS.

**Rollback:** Before canonical writes or any soft-hide occurs, code can roll back to the old release using the untouched `UserGifts` snapshot. Once a Relative has `is_hidden=1`, old code would show it again because it lacks the filter; roll forward or ship a tested compatibility filter. After canonical writes, do not drop tables or replay a lossy inverse. Roll forward or perform a separately reviewed reverse backfill; the legacy snapshot is stale after cutover. Keep rollback/forward decision and write gate explicit in deployment runbook.

## 4. API contract

All endpoints require `requireUser`; database work uses `withUserContext(authenticatedUserId, tx)`. IDs are UUIDs. JSON is camelCase. Reject unknown keys, invalid enum/date/URL/length, foreign tenant IDs, non-participant event links and cross-recipient links. For `directProductUrl`, enforce strict scheme validation: must parse as a valid URL with protocol `http:` or `https:`, no userinfo (`user:pass`), length ≤ 2048; reject unsafe schemes (`javascript:`, `data:`, `vbscript:`, `file:`) with `400 VALIDATION_ERROR` (per SPEC AC-01.4). Return stable errors `{code,message}`; `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `404 NOT_FOUND` for inaccessible/absent owned resources, `409 STATE_CONFLICT` for invalid transition/duplicate link/archival conflict, `500 INTERNAL_ERROR` without SQL detail.

### Canonical endpoints

- `GET /api/gift-items?relativeId=&status=&includeArchived=false` → `{items:[{giftId,catalogItemId,giftNameSnapshot,directProductUrl,targetOccasion,notes,categorySnapshot,archivedAt,deliveries:[{deliveryId,relativeId,status,givenAt,reaction,reactionNote,events:[{eventId,occurrenceDate}]}]}]}`. Paginate if needed; default maximum 100 per page, stable cursor `(updated_at,gift_id)`.
- `POST /api/gift-items` body `{giftName?,directProductUrl?,catalogItemId?,targetOccasion?,notes?,relativeIds:[uuid],eventIds?:[uuid]}`. Require at least one recipient for creating delivery; wishlist-only can use one recipient, while reusable unassigned idea is permitted only if BA confirms. Create item + independent IDEA delivery per recipient + optional per-recipient event links atomically. Reject event IDs that do not include every associated recipient in `EventParticipants`. `201` returns item and deliveries. Support create item without event, preserving AC-01.2.
- `PATCH /api/gift-items/{giftId}` updates item-level name/url/notes/occasion only; no status/reaction fields.
- `DELETE /api/gift-items/{giftId}` enforces locked PO archive policy (PO-Q1 / AC-04.4): if any delivery for this item has status `GIFTED`, the item and its deliveries are archived (`is_archived = 1`, `archived_at = SYSUTCDATETIME()`) and hidden from the active wishlist; hard delete is permitted ONLY when the item has zero GIFTED deliveries and is in `IDEA` status. Never cascade-delete historical gifting records.
- `DELETE /api/gift-deliveries/{deliveryId}` archives the delivery (`is_archived = 1`) if status is `GIFTED` to preserve history for duplicate warnings (AC-04.4 / US-05); hard delete is allowed only for non-GIFTED deliveries.
- `POST /api/gift-items/{giftId}/deliveries` body `{relativeIds:[uuid],eventIds?:[uuid]}` adds separate IDEA deliveries; validate all IDs before commit.
- `PATCH /api/gift-deliveries/{deliveryId}` body `{status?,givenAt?,reaction?,reactionNote?}`. GIFTED requires valid `givenAt` and reaction. A delivery can move to `PREPARING` or `ORDERED`, then `GIFTED`; `CANCELLED` is terminal unless user creates another delivery. No update to one delivery changes another.
- `PUT /api/gift-deliveries/{deliveryId}/events/{eventId}` validates same-user EventParticipants for that delivery and inserts link idempotently; `DELETE` unlinks only that pair and deletes its followup row. `409` for recipient not attending the event.
- `GET /api/gift-recommendations?relativeId=` performs bounded rule-based matching over active `CatalogGifts`, recipient LIKE tags and relationship taxonomy; exclude every TABOO match. No external inference service or API key. One batched query, bounded result set, and graceful empty result when taxonomy has no compatible mapping.
- `GET /api/gift-followups` returns only due prompt candidates for the authenticated user; `POST /api/gift-followups/{deliveryId}/{eventId}/{occurrenceDate}` body `{action:"GIFTED",givenAt,reaction,reactionNote? | "SNOOZE" | "CANCEL_AND_UNLINK"}`. All actions are idempotent for the composite prompt key. GIFTED updates only that delivery and resolves its prompt; SNOOZE leaves delivery status unchanged and sets `snooze_until=SYSUTCDATETIME()+48h`; CANCEL_AND_UNLINK marks only that delivery `CANCELLED`, removes this event link, resolves prompt, and preserves GiftItem/history.

### Compatibility adapter for existing clients

Keep `GET /api/gifts?eventId={uuid}` and `POST /api/gifts` and `PATCH /api/gifts/{id}`. GET returns one flattened row per delivery, preserving old keys (`giftId`, `relativeId`, `relativeName`, `eventId`, `giftNameSnapshot`, `status`, `givenAt`, `reactionNote`) and adding `itemId`, `deliveryId`, `reaction`, and `eventIds`. In this legacy projection `giftId` remains the **delivery ID** consumed by old `/api/gifts/{id}` PATCH; document this until all consumers switch. With eventId filter, return one row per delivery linked to that event (do not duplicate for other events). Legacy POST `{relativeId,giftName?,catalogItemId?,targetOccasion?,directProductUrl?,eventId?}` creates one GiftItem, one delivery, and optional link atomically. Legacy PATCH status changes only the identified delivery; `eventId:null` unlinks the event represented by the request context. Since the old contract has no event selector for unlink, reject ambiguous unlink when a delivery has multiple events (`409 EVENT_ID_REQUIRED`) and migrate event UI to the canonical DELETE event-link route. `eventId` values in URLs are identifiers only; never trust them without ownership and participant checks.

Update `/api/events` to batch-load linked deliveries for the returned page of events in one query, group in memory by event ID, and return the legacy gift card shape plus `deliveryId` and `itemId`; avoid one query per event. Home's `GET /api/gifts` adapter preserves current exact-event badge behavior. Completion of an event never changes delivery status.

## 5. Duplicate warnings, preferences, and prompt behavior

Duplicate checks are informational and never block save. Query only the selected recipient's `GIFTED` deliveries; match normalized item title/meaningful keywords or category snapshot, include linked event/occasion/year where available, and return bounded matched history. A multi-recipient item must evaluate each delivery independently. Category warning threshold remains AC-05.2: at least two same-category gifts in the prior two years. Avoid exposing other recipients' data.

Preference panel reads existing `RelativeTags` (`LIKE`/`TABOO`), relationship group and stored age/gender/profile facts under the authenticated tenant. **PO decision locked (NHA-16 / SPEC v1.3 AC-02.1):** Personal parameters such as clothing size, shoe size, preferred brand, or favorite drink use a single generic tag **`Khác`** within the existing `RelativeTags` table (`tag_type = 'LIKE'`, `tag_text = N'Khác'`, `normalized_tag = N'khac'`). The system strictly DOES NOT create separate columns, DOES NOT use prefixed tag schemes (such as `SIZE:`, `BRAND:`, `DRINK:`), and DOES NOT store distinct discrete values for size/brand/drink. The generic tag `Khác` is displayed in the preference panel as a neutral pill (alongside Likes, Taboos, and age/gender) for user awareness, and is not fed into catalog matching algorithm.

Followup candidates are derived from completed/past event occurrence and non-terminal linked deliveries. Compute occurrence dates using the existing event recurrence logic and the app's established local calendar timezone; store occurrence date as a `date`, not timestamp. Query candidates in batches (events + deliveries + followups), not N+1. Insert/upsert the unique followup key on first display so repeated GETs cannot create duplicate prompts. A prompt is visible when unresolved and `snooze_until IS NULL OR <= now`; after 48 hours it reappears. A gifted delivery resolves/suppresses prompts across all its event associations; event unlink deletes only that event's prompt state. **PO decision locked (NHA-16 / SPEC v1.3 AC-06.4):** Soft prompts operate strictly in-app only via inline prompt cards on `/gifts` and matching event cards on `/events`. Absolutely NO email, SMS, background reminder worker jobs, or external push channels.

## 6. Locked PO decisions (NHA-16 / SPEC v1.3 Alignment)

All three product decisions have been officially resolved and locked by PO on Linear `NHA-16` and synchronized into `SPEC-GIFT-LIFECYCLE.md` v1.3 (26 ACs):

1. **Gift Item deletion vs archive (PO-Q1 / AC-04.4):** **LOCKED.** Items or deliveries with `GIFTED` history are strictly archived/hidden (`is_archived = 1`, `archived_at = SYSUTCDATETIME()`), never hard-deleted. This guarantees: (1) preservation of memory history, and (2) intact dataset for duplicate warnings (`Duplicate Gift Warning` in US-05). Hard delete (`DELETE`) is permitted ONLY for items in `IDEA` status that have never been gifted.
2. **Preference attributes & Generic Tag `Khác` (PO-Q2 / AC-02.1):** **LOCKED.** Size, brand, and drink attributes use a single generic tag **`Khác`** within existing `RelativeTags`. The system strictly DOES NOT create separate columns, DOES NOT use prefixed tag schemes (`SIZE:`, `BRAND:`, `DRINK:`), and DOES NOT store distinct discrete values for size/brand/drink.
3. **Prompt placement (PO-Q3 / AC-06.4):** **LOCKED.** Soft prompts are strictly in-app only on `/gifts` and `/events`. Absolutely NO email, SMS, or external communication channels. API provides the same due prompt list to both surfaces; only one surface action resolves the shared prompt key.

Wishlist-only Gift Items are explicitly supported per AC-01.2 (created for a recipient's wishlist without requiring an event link). Legacy snapshot in `dbo.UserGifts` is retained as read-only for 30 days post-cutover before retirement.

## 7. Export, privacy, and operations

Version the account export `gifts` section to include `giftItems`, `giftDeliveries`, `giftDeliveryEvents`, and `giftFollowups`, or export flattened deliveries with item/event identifiers; preserve all fields from the old `gifts` projection for migration parity. CSV export must expose the new logical datasets or a documented flattened representation; enforce current per-table row caps and avoid N+1. Never export other tenants, raw security context, or hidden credentials. Private-note/Privacy Shield remains a presentation safeguard; API authorization, tenant RLS, participant FK and owner checks are the actual control. Return no PII beyond the current user's selected recipient panel.

## 8. Verification contract and risks

Before cutover, QA/Dev verify: (1) legacy row counts and field checksums reconcile; READY/GIVEN mappings and null reactions are intentional; (2) tenant A cannot read/write tenant B item, delivery, event, prompt or relative using guessed IDs; (3) DB rejects cross-tenant and non-participant event links; (4) adding one item to N recipients creates N independent delivery states/reactions; multiple events create distinct links; (5) unlink/delete event preserves wishlist, delivery and GIFTED history; (6) event completion never marks GIFTED; (7) snooze hides exactly 48 hours then resurfaces once; duplicate actions and repeated GET remain idempotent; (8) compatibility routes and event/Home badges still work; (9) recommendation excludes TABOO and needs no external API; (10) JSON/CSV export round-trips all legacy and new fields; (11) relative deletion with any gift including archived/legacy returns HIDDEN without losing history, repeat is idempotent, no gifts returns DELETED, concurrent gift/create versus delete cannot lose history, and full account deletion purges gifts; (12) migration retry/rollback behavior is exercised on a restored copy.

**Concrete risks:** existing GIVEN rows have no reaction value, so legacy history cannot satisfy the new required reaction invariant without an explicit legacy-null allowance; V010/V011 deletion procedures and direct `UserGifts` writes must be audited before cutover; the old table becomes stale after canonical writes; recurring event timezone/occurrence semantics must reuse the event planner; PO has officially locked the single generic tag Khác, eliminating prefix tag drift and attribute schema complexity. No migration, source change, runtime test, or QA execution was performed for this architecture deliverable.



## 9. Admin catalog governance & security disposition (NHA-21 / NHA-20)

Security review NHA-21 completed for the Admin Catalog module with zero High/Critical vulnerabilities. Core security baselines verified PASS:
- **Role authorization:** Authority is sourced exclusively from server-side database column `dbo.[user].app_role` (`CHECK app_role IN ('USER', 'CATALOG_ADMIN')`). Better-Auth config sets `input: false`, blocking client-side privilege escalation. Route handlers enforce `requireCatalogAdmin(request.headers)` and admin layouts enforce session role checks.
- **Tenant & database role boundaries:** User and recipient data remain isolated under `dbo.TenantPolicy`. Catalog tables are owned by database role `memoha_catalog`; `memoha_runtime` has read-only (`SELECT`) access to active catalog products and cannot modify catalog metadata.
- **Outbound redirection safety:** Affiliate URLs must use `https:` and belong to `CATALOG_ALLOWED_HOSTS`. `/go/[id]` issues `302 Found` with `Referrer-Policy: no-referrer`, UI uses `rel="sponsored nofollow noreferrer"`, and click tracking increments atomically only for active, unmutated targets.

### 9.1 Security findings disposition matrix (5 Low/Info)

| Finding | Severity | Disposition | Architectural decision & concrete mitigation |
|---|---|---|---|
| **F-1: Audit actor/time** | Low | **Fix now** | V015 adds `created_by varchar(36) NULL` and `updated_by varchar(36) NULL` to `dbo.CatalogGifts`. `POST /api/admin/catalog-gifts` stores `admin.userId` from `requireCatalogAdmin` in `created_by` and `updated_by`. `PUT` and `PATCH` update `updated_by = admin.userId` and `updated_at = SYSUTCDATETIME()`. Provides direct attribution for publishing and status toggles with zero overhead. |
| **F-2: Public-by-default (lack of draft/publish)** | Low | **Fix now** | Adopt minimal two-phase lifecycle via `is_active` boolean flag without heavy state-machine overhead. `POST /api/admin/catalog-gifts` accepts optional `isActive?: boolean` (defaults to `false` for Draft mode, or `true` when Admin explicitly chooses Publish). Recommendation query `GET /api/gift-recommendations` and user suggestions strictly filter `WHERE is_active = 1`. `PATCH /api/admin/catalog-gifts/{id}` provides instant toggle between Draft (`isActive: false`) and Published (`isActive: true`). |
| **F-3: `directProductUrl` lacks scheme validation** | Low | **Fix now** | Enforce scheme validation in `POST /api/gift-items`, `PATCH /api/gift-items/{id}`, and legacy `POST /api/gifts`: must be a valid URL with protocol `http:` or `https:`, no credentials, length ≤ 2048. Disallow `javascript:`, `data:`, `vbscript:`, `file:`. Return `400 VALIDATION_ERROR` if invalid. Fully closes SPEC AC-01.4 requirement. |
| **F-4: `imageUrl` lacks host allowlist** | Low | **Defer with rationale** | **Defer:** E-commerce catalog images originate across hundreds of merchant CDNs and dynamic storage buckets (Shopee CDN, Tiki, Lazada, Shopify, etc.). A strict host allowlist in application config would create severe operational breakage upon routine CDN subdomain rotations. Mitigations in place: strict `https:` scheme check, URL syntax validation, and safe UI rendering via Next.js `<Image>` / sanitized CSS to eliminate XSS. Host allowlisting / internal proxying will be addressed when introducing a dedicated media caching proxy. |
| **F-5: `X-Forwarded-For` spoofing on auth rate-limit** | Info | **Defer (Out of scope)** | **Defer to Infrastructure:** Rate limiting client IP extraction belongs to edge/reverse-proxy infrastructure (Caddy / Nginx / Cloudflare), not the application Gift Admin domain. In production deployment, reverse proxies must strip untrusted incoming `X-Forwarded-For` headers or Better-Auth must be configured with a trusted proxy header (e.g. `CF-Connecting-IP`). Out of scope for GIFT-01/NHA-20 sprint. |

### 9.2 Admin catalog API contract (Unblocking NHA-20)

All endpoints require `requireCatalogAdmin(request.headers)`. Database queries run via `createCatalogPool()` using the `memoha_catalog` role.

1. **`GET /api/admin/catalog-gifts`**
   - Returns all catalog items including draft/inactive items: `{ items: CatalogGift[] }`.
2. **`POST /api/admin/catalog-gifts`**
   - Body: `{ title: string, platform: string, affiliateUrl: string, originalUrl?: string | null, description?: string | null, imageUrl?: string | null, tags?: Array<{type: "LIKE" | "TABOO", text: string}>, groups?: CatalogGroup[], isActive?: boolean }`.
   - Behavior: Validates fields (`title` ≤ 255, `platform` ≤ 32, `description` ≤ 1000, `affiliateUrl` HTTPS + allowed host, `imageUrl` HTTPS, `originalUrl` HTTPS, tags ≤ 128 chars). Sets `is_active = @isActive ?? 0` (defaults to draft if omitted). Sets `created_by = admin.userId`, `updated_by = admin.userId`, `created_at = SYSUTCDATETIME()`, `updated_at = SYSUTCDATETIME()`. Atomically inserts tags and relationship groups.
   - Response: `201 Created` with full `CatalogGift`.
3. **`PUT /api/admin/catalog-gifts/{id}` (Content Edit — Resolves NHA-20 Gap)**
   - Path param: `id: uuid` of existing catalog item.
   - Body: `{ title: string, platform: string, affiliateUrl: string, originalUrl?: string | null, description?: string | null, imageUrl?: string | null, tags?: Array<{type: "LIKE" | "TABOO", text: string}>, groups?: CatalogGroup[], isActive?: boolean }`.
   - Behavior: Validates all inputs using the same rules as create. In a single transaction:
     - Updates `dbo.CatalogGifts` (`title`, `description`, `image_url`, `platform`, `affiliate_url`, `original_url`, optional `is_active`, `updated_by = admin.userId`, `updated_at = SYSUTCDATETIME()`).
     - Deletes existing rows in `dbo.CatalogGiftTags` for this item and re-inserts updated tag set with normalized forms.
     - Deletes existing rows in `dbo.CatalogGiftGroups` for this item and re-inserts updated group set.
   - Returns: `200 OK` with updated `CatalogGift`, or `404 NOT_FOUND` if item does not exist.
4. **`PATCH /api/admin/catalog-gifts/{id}` (Publish / Hide / Toggle Active)**
   - Body: `{ isActive: boolean }`.
   - Behavior: Updates `is_active = @isActive`, `updated_by = admin.userId`, `updated_at = SYSUTCDATETIME()`.
   - Returns: `200 OK` `{ isActive: boolean }`.

### 9.3 Developer implementation checklist for NHA-20

- [ ] Add `created_by` and `updated_by` columns to `CatalogGifts` in migration V015.
- [ ] Implement `updateCatalogGift(adminId, catalogItemId, input)` in `src/features/catalog/repository.ts` and expose via `PUT /api/admin/catalog-gifts/[id]/route.ts`.
- [ ] Support `isActive` and `adminId` persistence in `publishCatalogGift` (`POST /api/admin/catalog-gifts`).
- [ ] Add `directProductUrl` scheme validation (`http:` / `https:`) in gift validation logic and reject invalid protocols.
- [ ] Update Admin UI (`src/app/(admin)/catalog/page.tsx`): support edit mode (populate form from existing item), add Draft vs Publish buttons, show active/draft status badges.


## 10. V015 DDL Contract (`migrations/V015__gift_lifecycle.sql`)

Tài liệu chi tiết mã nguồn DDL đầy đủ được lưu tại [ARCH-GIFT-V015-DDL.md](file:///D:/Project_hoangdn/memoha/docs/arch/ARCH-GIFT-V015-DDL.md). Dưới đây là tóm lược các thành phần kỹ thuật đã chốt để Developer áp dụng trực tiếp:

1. **Additive Schema & Tables:**
   - `dbo.CatalogGifts`: Thêm cột `created_by varchar(36) NULL` và `updated_by varchar(36) NULL`.
   - `dbo.GiftItems`: `gift_id uniqueidentifier PK`, `user_id`, `catalog_item_id FK`, `gift_name_snapshot nvarchar(255) NOT NULL`, `direct_product_url nvarchar(2048) NULL`, `target_occasion nvarchar(255) NULL`, `notes nvarchar(1000) NULL`, `category_snapshot nvarchar(128) NULL`, `is_archived bit NOT NULL DEFAULT 0`, `archived_at datetime2(3) NULL`, timestamps. Composite unique `UQ_GiftItems_User_Gift (user_id, gift_id)`.
   - `dbo.Relatives`: thêm `is_hidden bit NOT NULL DEFAULT 0`, `deleted_at datetime2(3) NULL` và CHECK đồng nhất hai cột.
   - `dbo.GiftDeliveries`: `delivery_id uniqueidentifier PK`, `user_id`, `gift_id FK`, `relative_id FK`, `recipient_name_snapshot nvarchar(255) NOT NULL`, `status varchar(16) NOT NULL DEFAULT 'IDEA'` (`CHECK: IDEA, PREPARING, ORDERED, GIFTED, CANCELLED`), `given_at date NULL`, `reaction varchar(16) NULL` (`CHECK: LOVED, NEUTRAL, UNUSED`), `reaction_note nvarchar(1000) NULL`, `legacy_import bit NOT NULL DEFAULT 0`, `is_archived bit NOT NULL DEFAULT 0`, `archived_at datetime2(3) NULL`. Unique constraints: `(user_id, delivery_id)` và `(user_id, delivery_id, relative_id)`. Ràng buộc `CK_GiftDeliveries_gifted_invariant`: yêu cầu `given_at` và `reaction` khi `status = 'GIFTED' AND legacy_import = 0`; cho phép null reaction khi `legacy_import = 1`.
   - `dbo.GiftDeliveryEvents`: `(user_id, delivery_id, relative_id, event_id)` với PK `(user_id, delivery_id, event_id)`, FK kép tới `GiftDeliveries(user_id, delivery_id, relative_id)` và `EventParticipants(user_id, event_id, relative_id)`.
   - `dbo.GiftFollowups`: `followup_id uniqueidentifier PK`, `(user_id, delivery_id, event_id, occurrence_date)` UNIQUE prompt key, `snooze_until datetime2(3) NULL`, `resolved_at datetime2(3) NULL`, FK tới `GiftDeliveryEvents ON DELETE CASCADE`.

2. **Bảo mật RLS & Quyền CSDL:**
   - Cả 4 bảng được gắn vào `dbo.TenantPolicy` với cả `FILTER PREDICATE` và `BLOCK PREDICATE` thông qua hàm `dbo.TenantAccess(user_id)`.
   - `memoha_runtime` được cấp `SELECT, INSERT, UPDATE, DELETE` trên 4 bảng mới.
   - `memoha_auth` bị `DENY` toàn bộ trên 4 bảng mới.
   - Bảng `dbo.UserGifts` cũ bị `REVOKE INSERT, UPDATE, DELETE` từ `memoha_runtime`, chỉ giữ quyền `SELECT` làm read-only snapshot trong thời gian chuyển tiếp.

3. **Chuyển đổi dữ liệu cũ (Backfill Script):**
   - Tắt tạm thời `TenantPolicy` (`STATE = OFF`) trong transaction migration để quét toàn bộ tenants.
   - Kiểm tra tính toàn vẹn khóa ngoại trước khi chuyển: nếu tồn tại `event_id` không khớp trong `EventParticipants`, hủy bỏ migration (`THROW 51501`).
   - Chuyển `UserGifts` sang `GiftItems` giữ nguyên `gift_id`.
   - Chuyển `UserGifts` sang `GiftDeliveries` với `delivery_id = ug.gift_id`, ánh xạ status (`READY -> PREPARING`, `GIVEN -> GIFTED`), set `legacy_import = 1`.
   - Chuyển liên kết sự kiện sang `GiftDeliveryEvents` cho các dòng có `event_id IS NOT NULL`.
   - Đối chiếu số lượng dòng (Row count reconciliation): nếu lệch dòng giữa `UserGifts` và `GiftItems`/`GiftDeliveries`, kích hoạt rollback (`THROW 51502`). Bật lại `TenantPolicy` (`STATE = ON`).

4. **Nâng cấp các thủ tục xóa Child-first (`CREATE OR ALTER`):**
   - `dbo.DeleteRelative`: Khóa recipient trong transaction; nếu còn bất kỳ delivery/UserGifts nào, đặt `is_hidden=1`/`deleted_at` và trả `HIDDEN`. Chỉ khi không còn gift record nào mới xóa child-first và trả `DELETED`; không xóa GiftItems độc lập. Archive vẫn được tính là còn quà.
   - `dbo.RequestAndDeleteAccount`: Xóa sạch 4 bảng quà mới child-first -> Xóa UserGifts -> Xóa toàn bộ các bảng nghiệp vụ và bảng tài khoản theo đúng thứ tự V014.
   - `dbo.AdminDeleteAccount`: Tương thích hoàn toàn với V016, dọn dẹp sạch 4 bảng quà mới trước khi purge user.
   - `dbo.DeleteEvent`: Xóa followups của event -> Xóa `GiftDeliveryEvents` (bảo toàn 100% `GiftDeliveries` và `GiftItems`) -> Cập nhật `UserGifts.event_id = NULL` -> Xóa nhắc nhở, completions, participants và event.

5. **Quy chuẩn Tag sở thích (PO Decision NHA-16 / AC-02.1):**
   - Tuyệt đối không tạo thêm bảng hay cột riêng cho size/brand/drink.
   - Sử dụng tag duy nhất `Khác` trong `dbo.RelativeTags` (`tag_type = 'LIKE'`, `tag_text = N'Khác'`, `normalized_tag = N'khac'`).
