# ARCH-INTERACTIONS — DB & API Contract

Status: contract draft for implementation. Basis: `docs/specs/SPEC-INTERACTIONS.md` v1.0 and current V003 `dbo.InteractionNotes`, `/api/interactions`, `src/features/interactions/*`. V019 is additive; do not rename the legacy table during rollout.

## Data model and migration

V019 creates `dbo.InteractionTypes` keyed by `(user_id,type_id)` with unique per-user name, Lucide icon key, system/active flags and sort order. It alters legacy `InteractionNotes.relative_id` to nullable and adds nullable `interaction_type_id`; existing `interaction_type` text, IDs, timestamps, event references and notes remain intact. New many-to-many links live in `InteractionParticipants(user_id,interaction_id,relative_id)`, with composite FKs to both parent and `Relatives`, cascade only from interaction/relative deletion, and unique participant membership. Indexes support per-relative history and event/date search.

Migration backfills each non-null legacy relative link idempotently. Invalid legacy rows are not discarded: FK integrity means migration stops and rolls back atomically if a referenced relative is missing; investigate/repair that data before retrying. Type strings stay as legacy display values; no lossy auto-merge into custom types. Starter types (5 per-user defaults) are provisioned idempotently by the types service on first authenticated read, not as global rows without an owner. Existing writes remain readable during rollout; deployment order is migration, compatible API, then UI. Backout: stop new writes, restore previous application; retain additive tables/columns and data. Dropping them is a separate reviewed migration after export/reconciliation.

RLS uses existing `dbo.TenantAccess(user_id)` filter plus AFTER INSERT/UPDATE block predicates for both new tables, preserving fail-closed tenant context. `InteractionNotes` keeps its existing policy. `memoha_runtime` gets CRUD on new tables; `memoha_auth` is explicitly denied. Every application query still includes authenticated `userId` and executes through `withUserContext`; RLS is defense in depth.

## API

All routes require `requireUser`; user identity is derived server-side, never accepted from body/query. JSON errors are `{code,message,details?}`. Validation 400, missing/foreign IDs 404, duplicate type name 409, type-in-use deletion 409 (`TYPE_IN_USE`), unauthenticated 401. Page size is 10, max 50; deterministic order `(occurred_at_utc DESC, interaction_id DESC)`. Date filters are inclusive UTC instants.

### Interaction types

- `GET /api/interaction-types`: `{items:[{typeId,name,icon,isSystem,isActive,sortOrder}]}`; authenticated lazy idempotent starter seeding.
- `POST /api/interaction-types`: `{name,icon}` → 201 item; trim name (1–50), icon must be an allowlisted Lucide key.
- `PATCH /api/interaction-types/{typeId}`: `{name?,icon?,isActive?,sortOrder?}`. System rows may be renamed/reordered/deactivated per spec, but cannot be deleted; confirm against AC before implementing if it specifies otherwise.
- `DELETE /api/interaction-types/{typeId}`: hard-delete only when no interaction references it; otherwise 409 with `usedInteractionsCount`.

### Interactions and Quick Note

- `GET /api/interactions?relativeId=&eventId=&fromUtc=&toUtc=&q=&page=1&pageSize=10`: relative filter is participant `EXISTS` (one interaction appears once even if matching several relatives); event and date filters combine with AND; `q` searches note and participant display names. Return `{items,total,page,pageSize}` with participant summaries and event/type labels.
- `POST /api/interactions`: `{relativeIds:string[],eventId?:string|null,contextMode:'EVENT'|'CUSTOM',interactionTypeId?:string,occurredAtUtc:string,note:string}`. Require 1+ distinct owned, visible relatives; event mode requires owned event; custom mode requires active owned type. `note` trimmed length 2–2000; `occurredAtUtc <= serverNow + 1 minute`. Insert parent+participants atomically; update each relative `last_contact_at` to max(existing, occurredAtUtc). 201 returns canonical item.
- `GET /api/interactions/{id}`, `PATCH /api/interactions/{id}` (same mutable fields and complete participant replacement), `DELETE /api/interactions/{id}` (transactional cascade of participants). Missing/foreign entities have identical 404 response.
- Quick Note must call the same `POST /api/interactions` service and persist in `InteractionNotes`; no separate notes table or alternate endpoint semantics. Dashboard shortcut may use `POST /api/interactions/quick-note` adapter with `{relativeIds,note,occurredAtUtc?}`; adapter resolves default type and delegates to the same transaction/service. Keep old Dashboard payload temporarily via adapter that translates legacy `relativeId/type` into a one-element `relativeIds` request.

## Consistency, security and acceptance coverage

All participant IDs and event/type IDs are ownership-validated inside the write transaction, with lock-protected checks to avoid TOCTOU. Replacing participants validates the full set before deleting old links. Profile timelines join through participants and group by interaction ID to avoid duplicates. Type deletion checks references and deletes under a serializable/UPDLOCK transaction. Never trust client `userId`, type names as SQL, or raw icon identifiers outside the allowlist.

AC trace: navigation/view/empty (01–02) UI; create/multi-relative/event/custom/validation (03–05) POST+participants; type CRUD/starter/safe delete (06) types routes; search/filter/pagination (07) GET query; drawer/edit/delete/profile sync (08) detail/PATCH/DELETE and participant join. QA must verify legacy rows remain visible, one interaction appears once per relative, tenant-crossing IDs fail closed, concurrent duplicate type names and delete-vs-use are safe, and Quick Note shares the canonical store.

## Known implementation gaps / rollout risks

Current code is single-relative and stores free-text `interaction_type`; the migration enables transition but the old repository must be upgraded before multi-relative writes. Existing `IX_InteractionNotes_user_relative_occurred` references the altered nullable column and remains valid for legacy reads. V019 must be applied only once through migration runner; production table size/lock window is unknown. No API implementation, DB execution, or tests were performed for this contract.
