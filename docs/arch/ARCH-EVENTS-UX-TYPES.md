# ARCH-EVENTS-UX-TYPES — Event UX, Custom Types, and Settings

- **Ticket:** EVT-06 / `tasks/TASK-EVENTS-UX-TYPES.md`
- **Business baseline:** `docs/specs/SPEC-EVENTS-UX-TYPES.md` v1.2 (27 AC; three PO decisions locked).
- **UI reference:** `docs/design/DESIGN-EVENTS-UX-TYPES.md` v1.2.
- **Prerequisite:** EVT-05 and `migrations/V012__event_gift_links.sql`.
- **Status:** technical contract. No implementation or migration is changed by this document.

## 1. Scope and architecture

Keep the current Next.js application, SQL Server, Better Auth, tenant RLS, and reminder worker. Add one forward migration (V013) and small authenticated APIs. Custom occasion types are owner-scoped data; fixed system types remain the five existing codes. A nullable reference distinguishes custom event types from existing/default/legacy values without rewriting old events.

The three PO decisions are requirements: account settings can edit only display name; `CATALOG_ADMIN` manages one system Gmail sender while users manage reminder offsets and see service status; deleting a custom type in use is rejected and never remaps an event to `OTHER`.

## 2. Current-state evidence and compatibility boundaries

- `V004__events.sql` stores `SchedulesEvents.event_type nvarchar(64)`, keeps event ownership in `user_id`, and already protects event/participant/completion tables with `TenantPolicy`. Existing code stores the five built-in codes but `validateEventInput` currently accepts any non-empty type string.
- `V005__reminders.sql` limits `ReminderDeliveries.offset_days` to `(14,7,1)`. `V008__reminder_runtime_procedure.sql` exposes `ManageReminderDeliveries` with fixed `@due_at_14/@due_at_7/@due_at_1`; `src/features/reminders/planner.ts` calculates `[14,7,1]`, then calls that procedure. The worker claims and sends persisted deliveries; it reads per-user reminder consent before send.
- `src/worker/send-reminder.ts` currently creates a Nodemailer transport from `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, and `SMTP_FROM`. `src/server/auth/email.ts` separately sends Better Auth verification/reset mail from server environment settings.
- `src/server/auth/require-user.ts` has server-side `requireUser` and `requireCatalogAdmin`; both check verified email, ACTIVE account and the session's `app_role` (session read disables cookie cache). UI role checks alone are insufficient.
- `src/app/(app)/layout.tsx` currently redirects every `CATALOG_ADMIN` to `/catalog`; `src/app/(admin)/layout.tsx` is also admin-only. Thus the current route layout blocks an admin from `/settings`, although AC-09.1 requires it.
- `src/app/(app)/settings/page.tsx` currently contains privacy toggles, export and account deletion, but no profile, reminder-offset or sender configuration API. Better Auth owns `dbo.[user].name/email/app_role/createdAt`; `memoha_runtime` is explicitly denied direct access to `dbo.[user]` in V002. Profile writes must use a server-authenticated Better Auth update path/auth DB capability, not a CRM role bypass.

Keep EVT-05 `eventId` gift links, event completion, reminder consent, Privacy Shield and existing auth email delivery. New custom event type references are independent of gift links. Admin-configured Gmail applies to the reminder worker in this contract; verification/reset messages retain their existing server-only auth mail path. The BA AC places Gmail config in reminder settings and does not specify changing auth-email delivery. If PO intended one sender for auth emails too, that is a separate behavior decision before implementation.

## 3. Migration V013 — cumulative, forward-only

Create `migrations/V013__events_ux_types_settings.sql` after V012. Do not edit V001–V012. Apply the migration before deploying code that uses it. Existing `SchedulesEvents.event_type` values remain byte-for-byte unchanged and `event_type_id` starts NULL for every current event. Existing reminder users continue to receive the current default offsets `[14,7,1]` without backfill. No existing SMTP secret is read or copied into this migration.

### 3.1 Custom event types

```sql
CREATE TABLE dbo.UserEventTypes (
  event_type_id uniqueidentifier NOT NULL PRIMARY KEY DEFAULT NEWID(),
  user_id varchar(36) NOT NULL REFERENCES dbo.[user](id),
  display_name nvarchar(64) NOT NULL,
  normalized_name nvarchar(64) COLLATE Latin1_General_100_CI_AS_SC NOT NULL,
  created_at datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  updated_at datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  CONSTRAINT UQ_UserEventTypes_User_Id UNIQUE (user_id, event_type_id),
  CONSTRAINT UQ_UserEventTypes_User_Name UNIQUE (user_id, normalized_name),
  CONSTRAINT CK_UserEventTypes_Name CHECK (LEN(LTRIM(RTRIM(display_name))) BETWEEN 1 AND 64)
);

ALTER TABLE dbo.SchedulesEvents ADD event_type_id uniqueidentifier NULL;
ALTER TABLE dbo.SchedulesEvents
  ADD CONSTRAINT FK_SchedulesEvents_UserEventType
  FOREIGN KEY (user_id, event_type_id)
  REFERENCES dbo.UserEventTypes (user_id, event_type_id);
CREATE INDEX IX_SchedulesEvents_user_event_type
  ON dbo.SchedulesEvents(user_id, event_type_id);
```

`normalized_name` is the trimmed NFC name; the case-insensitive unique index enforces per-owner duplicate prevention at the database boundary. The API also compares against the five immutable built-in labels/codes case-insensitively, so a custom entry cannot shadow `BIRTHDAY`, `ANNIVERSARY`, `MEETING`, `HOLIDAY`, `OTHER` or their displayed names. Defaults are constants, not rows a user can mutate.

For legacy/default events `event_type_id IS NULL`, and the existing `event_type` field stays untouched. For a new custom event, set `event_type_id` to the tenant-owned type ID and `event_type` to its current display name. On rename, update the type row and the `event_type` snapshot for matching `(user_id,event_type_id)` events in one transaction. This preserves existing readers (including timeline/export) and makes all affected cards show the new label immediately. FK `NO ACTION` is a final race guard against deleting a referenced type.

Add filter and insert/update block predicates for `UserEventTypes` to `dbo.TenantPolicy`; grant CRUD only to `memoha_runtime`, deny `memoha_auth`. `SchedulesEvents` retains its current RLS; its `(user_id,event_type_id)` FK prevents a forged cross-tenant reference even if application validation regresses. API reads/writes always use `withUserContext`.

### 3.2 User reminder offsets

```sql
ALTER TABLE dbo.UserSettings ADD reminder_offsets_configured bit NOT NULL
  CONSTRAINT DF_UserSettings_reminder_offsets_configured DEFAULT (0) WITH VALUES;

CREATE TABLE dbo.UserReminderOffsets (
  user_id varchar(36) NOT NULL REFERENCES dbo.[user](id),
  offset_days smallint NOT NULL,
  created_at datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  CONSTRAINT PK_UserReminderOffsets PRIMARY KEY (user_id, offset_days),
  CONSTRAINT CK_UserReminderOffsets_Range CHECK (offset_days BETWEEN 1 AND 90)
);
```

Add filter and block predicates for `UserReminderOffsets` to `TenantPolicy`; grant CRUD to `memoha_runtime`, deny `memoha_auth`. The `UserSettings` flag distinguishes a never-customized account (effective defaults `[14,7,1]`) from an intentionally saved empty list. The flag defaults to false for all existing rows. A saved list may contain 0–5 distinct integer offsets; this contract adds no minimum that the spec does not state. The API serializes writes using a transaction and a lock on the owner `UserSettings` row, replaces the child rows atomically, and rejects more than five values. PK and CHECK constraints enforce uniqueness/range independently.

Replace `CK_ReminderDeliveries_Offset` in this new migration with `CHECK (offset_days BETWEEN 1 AND 90)`; keep the existing key/status/FK/indexes. Add a new `dbo.SyncReminderDeliveriesV2` procedure rather than changing V008's old procedure/signature. It must:

- require `SESSION_CONTEXT('user_id')` to equal its `@user_id`, matching `ManageReminderDeliveries`;
- accept a small JSON array of `{ "offsetDays": number, "dueAtUtc": ISO-8601|null }`, validate integer range/uniqueness, event ownership, and no more than 5 entries;
- within one transaction, cancel obsolete `PENDING` deliveries for the event/occurrence when offsets are removed, preserve SENT/PROCESSING history, and insert/update only eligible future `PENDING` rows idempotently;
- expose only `EXECUTE` to `memoha_runtime`, with `EXECUTE AS OWNER`; do not grant runtime direct CRUD on `ReminderDeliveries` (V008 revoked it).

The application planner continues to calculate due dates using the existing `Asia/Ho_Chi_Minh` 08:00 rule, reads the effective per-user offset set, and calls V2. `GET`/`CANCEL` can continue using V008's compatible operations. Saving offsets while reminders are enabled re-syncs active upcoming events; when disabled, save preferences but do not schedule/send. Existing `ReminderDeliveries` rows remain intact and the worker's claim/retry/status state machine is unchanged.

### 3.3 System Gmail sender — server-only encrypted singleton

```sql
CREATE TABLE dbo.SystemMailSender (
  singleton_id tinyint NOT NULL PRIMARY KEY CONSTRAINT CK_SystemMailSender_OneRow CHECK (singleton_id = 1),
  sender_email varchar(255) NOT NULL,
  sender_name nvarchar(128) NOT NULL,
  app_password_ciphertext varbinary(512) NOT NULL,
  app_password_nonce binary(12) NOT NULL,
  app_password_tag binary(16) NOT NULL,
  encryption_key_version varchar(32) NOT NULL,
  config_revision uniqueidentifier NOT NULL DEFAULT NEWID(),
  last_tested_revision uniqueidentifier NULL,
  last_tested_at datetime2(3) NULL,
  last_test_succeeded bit NULL,
  updated_at datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
);
```

No row is seeded: configuration is unconfigured/paused until an Admin saves a valid sender. The API encrypts App Password with AES-256-GCM, a fresh 96-bit nonce, authentication tag, and key version. The encryption key is an independently provisioned server secret (`MAIL_SENDER_ENCRYPTION_KEY` or secret-manager equivalent), never a DB column, `NEXT_PUBLIC_*` variable, source constant, or client value. SMTP host/port/TLS mode are fixed server configuration for Gmail (`smtp.gmail.com`, authenticated TLS/STARTTLS); do not accept a host/port from the browser, which would create an SSRF path. SMTP username is the validated sender email. Reject CR/LF in sender fields and use a structured Nodemailer `from` value. If it is absent/invalid, fail closed and show service paused; do not store plaintext. Keep the key in web and worker server runtime only. Decrypt into process memory immediately before SMTP use; never print decrypted values. Any key rotation re-encrypts the singleton and updates key version/revision before retiring the old key; unknown versions pause sends safely.

`memoha_runtime` gets only required access to the singleton for Admin API; `memoha_worker` gets SELECT; `memoha_auth` is denied. This singleton is global configuration, not tenant data, so it has no user RLS predicate. Authorization is enforced server-side by each Admin handler before reading/writing/decrypting. The Admin public response contains `configured`, sender address/name, `hasAppPassword`, safe service status and timestamps only. It never includes ciphertext, nonce, tag, encryption key or password. The route must redact request bodies from logs, APM, error reports and exception serialization.

Status semantics: `ACTIVE` means a complete sender configuration exists and its ciphertext can be decrypted with a provisioned key; `PAUSED` means no complete configuration/key is available. This is readiness, not a live Gmail availability promise. Keep last-test result/timestamp as separate admin diagnostics; a failed test is visible to Admin but does not rewrite user consent or discard reminder rows. Worker transport errors remain in existing reminder delivery status/log handling and must not include credentials or SMTP auth response payloads.

Compatibility during rollout: V013 creates no credential and does not copy secret values from process env. Until a DB singleton exists, retain the current worker environment transport as a clearly marked legacy fallback; once Admin saves a DB config, it takes precedence. User status reports legacy service as active only from server-side presence of the existing SMTP host/from/user settings (never their values); if neither configured path is complete, status is paused. This preserves the currently deployed worker path and avoids requiring an agent to inspect `.env`. Remove fallback only in a later, explicitly planned rollout after environment delivery has been retired.

The web process needs the same encryption key to decrypt for the AC-required test send. It uses the same internal mail transport library/config parser as the worker, but a distinct process transporter cache keyed by `config_revision`; a config update must never keep sending with a stale cached credential. Better Auth auth emails continue using `src/server/auth/email.ts` environment transport under this scope.

## 4. API contracts

All payloads are JSON, UUIDs are canonicalized server-side, and error responses use `{ "code": "...", "message": "..." }`. Never accept `userId`, role, `usedEventsCount`, service status, or email recipient as authoritative from the client. User-owned operations run under the session user's `withUserContext`.

### 4.1 Occasion types and event assignment

| Method/path | Authorization | Contract |
|---|---|---|
| `GET /api/event-types` | Active verified USER | Return five defaults (fixed code/name, `isDefault:true`) and this user's custom types (`id`, `name`, `usedEventsCount`, `isDefault:false`). Compute counts set-wise; do not issue one count query per type. `Cache-Control: no-store`. |
| `POST /api/event-types` | Active verified USER | Body `{ "name": string }`; trim/NFC, 1–64 code points as product input, reject control/HTML payloads and case-insensitive duplicates against defaults and owner types. `201 {id,name,usedEventsCount:0,isDefault:false}`. |
| `PATCH /api/event-types/{id}` | Active verified USER | Body `{ "name": string }`; same validation/duplicate rules excluding current type. In one transaction lock owner type, update name and matching event_type display snapshots; preserve dates, participants, reminders and gift links. Return updated type/count. |
| `DELETE /api/event-types/{id}` | Active verified USER | Count events by `user_id` and `event_type_id` under transaction/serializable key lock. If >0 return `409 EVENT_TYPE_IN_USE` and `{usedEventsCount}`; otherwise delete. FK rejects concurrent reference creation; map that race to same 409. No event is changed/remapped. |

Default types have no row ID, so PATCH/DELETE cannot target them. Missing or another user's ID returns 404 (no existence leak). New event API keeps existing `eventType` for the five codes and adds optional `eventTypeId` for a custom type; they are mutually exclusive. The server resolves owner and display name; it never trusts a client-supplied custom label. GET event models keep `eventType` as the display label for UI, add nullable `eventTypeId`, and preserve the fixed code for default/legacy rows. Type filters compare stable `eventTypeId` for custom values and code for defaults.

### 4.2 Profile

| Method/path | Authorization | Contract |
|---|---|---|
| `GET /api/account/profile` | Active verified USER or CATALOG_ADMIN | Return `{name,email,emailVerified,appRole,createdAt}` from the server session/auth source, `Cache-Control: no-store`. |
| `PATCH /api/account/profile` | Same | Body only `{name:string}`; trim, require 1–255 characters. Update only the authenticated user's Better Auth `name`; do not accept `email`, `app_role`, `createdAt`, password or user ID. Return the same public fields. |

Use an auth-supported server update path/`AUTH_DATABASE_URL` capability since V002 denies `memoha_runtime` access to `dbo.[user]`. Re-read/refresh the session-backed profile after success so the new name applies app-wide. The route must enforce session identity even if the client submits extra keys (reject them with 400).

### 4.3 Reminder preferences and Gmail

| Method/path | Authorization | Contract |
|---|---|---|
| Existing `GET /api/settings/reminders` | Active USER or CATALOG_ADMIN | Preserve `serviceRemindersEnabled`; add `offsetDays` effective list (descending). Return defaults `[14,7,1]` if `reminder_offsets_configured=0`, otherwise persisted list including an intentional `[]`. `no-store`. |
| Existing `POST /api/settings/reminders` | Active USER or CATALOG_ADMIN | Preserve existing `{enabled:boolean}` behavior and response; keep consent/audit and cancel/resync semantics. |
| `PUT /api/settings/reminders` | Active USER or CATALOG_ADMIN | Body `{offsetDays:number[]}`. Accept 0–5 unique integers 1–90; no numeric strings/fractions. Atomic replace, persist configured flag, then resync if service enabled. Return normalized descending list. Invalid input: 400; concurrent write serializes. |
| `GET /api/settings/email-sender/status` | Active USER or CATALOG_ADMIN | Return only `{status:"ACTIVE"|"PAUSED"}` using configuration/key readiness above. Never include sender credential. |
| `GET /api/settings/email-sender` | `requireCatalogAdmin` | Return safe admin metadata only: `{configured,senderEmail,senderName,hasAppPassword,status,updatedAt,lastTestedAt}`. |
| `PUT /api/settings/email-sender` | `requireCatalogAdmin` | Body `{senderEmail,senderName,appPassword?,configRevision?}`. Validate email, trim/length limits, reject unexpected fields; first save requires password, later omitted/empty preserves current encrypted credential, supplied value rotates it. Return safe metadata only. Use optimistic `configRevision` or row lock; never return any secret material. |
| `POST /api/settings/email-sender/test` | `requireCatalogAdmin` | Empty body only; no `to` field. Send one fixed diagnostic message to the authenticated Admin's verified session email. On success update `last_tested_revision` to current revision and return `{status:"SUCCEEDED",lastTestedAt}`; on failure return safe `502 MAIL_TEST_FAILED`, record failure for this revision, and log only correlation ID/provider category (no address, body, SMTP transcript, or secret). Do not change global config readiness or reminder consent. Rate limit per admin. |

The test button is required by SPEC AC-09.1 and therefore belongs in this scope. It must never permit arbitrary recipient selection. Automated tests inject a fake transport or local Mailpit sink that rejects non-test domains; they assert exactly one fixed message to a controlled sink and assert no outbound network/real Gmail call. A real Admin-initiated test is the only path that reaches the verified Admin mailbox; the recipient is taken from the authenticated server session, never request JSON. QA uses disposable verified admin identity mapped to a sink, not a teammate/customer address.

### 4.4 Error matrix

| HTTP | Code | Meaning |
|---|---|---|
| 400 | `INVALID_REQUEST` | Invalid fields, empty/long/duplicate type name, unsupported event type selector, invalid offsets, or extra profile/email-sender fields |
| 401 | `UNAUTHENTICATED` | Missing or expired session |
| 403 | `FORBIDDEN` | Inactive/unverified account or non-`CATALOG_ADMIN` calling sender-admin API |
| 404 | `EVENT_TYPE_NOT_FOUND` | Type absent or belongs to another user |
| 409 | `EVENT_TYPE_IN_USE` | One or more events still reference type; includes authoritative `usedEventsCount` |
| 409 | `CONFIG_REVISION_CONFLICT` | Admin edited stale sender config; reload safe metadata before retry |
| 503 | `MAIL_CONFIGURATION_UNAVAILABLE` | Missing/invalid encryption key or no ready sender; no send attempted |
| 502 | `MAIL_TEST_FAILED` | SMTP validation/test send failed; safe generic message only |
| 500 | `INTERNAL_ERROR` | Unexpected server failure; no raw SQL/SMTP details exposed |

## 5. Authorization, privacy, and concurrency rules

1. Admin route protection is server-side `requireCatalogAdmin` on every GET/PUT/test request; do not rely on hiding an Admin card, `app_role` query/body, or a client-rendered role check. Current Admin `/settings` redirect must be refactored: move the settings route behind a shared authenticated route layout that permits both roles, while preserving USER-only protection on other personal routes and CATALOG_ADMIN-only catalog routes. Keep public URL `/settings` unchanged and pass the verified actor into AppShell. Settings profile/reminder APIs accept both active roles; type CRUD remains USER-only.
2. Custom types and reminder offsets are user-owned and RLS-protected by `user_id`; composite owner FKs prevent cross-tenant event references. Admin sender is intentionally singleton/global and its only API write path is Admin-guarded. Worker receives read-only sender access and the minimum reminder permissions already used by its dedicated DB login.
3. `appPassword` is write-only. Use TLS; never place it in URL, client state after save, analytics, toast, logs, APM, crash reports, SQL error text, or HTML hydration data. API response includes a boolean `hasAppPassword`, not a mask that could be mistaken for stored plaintext. Use `Cache-Control: no-store` for admin settings.
4. Sender test uses server-held verified Admin email, no caller-provided `to`; fixed subject/body without user data. SMTP test errors are normalized; don't include raw Nodemailer error objects. Rate limiting avoids repeated external sends. Automated QA uses a transport stub/Mailpit sink and blocks outbound network.
5. Type deletion and event creation/rename are transactional. Use owner-scoped row/range locks and the composite FK. A concurrent event insert that wins first makes delete return 409; a delete that wins first causes event creation to return 404. No race can leave an event with a dangling custom type.

## 6. AC coverage (27/27)

| AC | Contract/evidence |
|---|---|
| AC-01.1–01.2 | Remove only `/events` email banner; preserve settings toggle API and worker behavior (§2, §7). |
| AC-02.1–02.2 | Event card UI only; preserve event/gift APIs, click actions and completion (§2, §7). |
| AC-03.1–03.2 | Presentation-only animation and reduced-motion behavior; no schema/API effect. |
| AC-04.1–04.3 | Drawer remains UI state; existing `/events/new` URL and create API remain supported. |
| AC-05.1–05.3 | Existing event create validation/date/participant contract remains, with optional tenant-checked `eventTypeId`. |
| AC-06.1–06.7 | Immutable defaults, tenant CRUD, case-insensitive uniqueness, immediate rename, atomic count/delete 409, no remap (§3.1, §4.1). |
| AC-07.1–07.2 | Navigation order is presentation only; no API/schema change. |
| AC-08.1–08.4 | Read-only account metadata and name-only profile patch with 1–255 validation and auth DB write (§4.2). |
| AC-09.1–09.2 | Server-enforced `CATALOG_ADMIN`, shared sender, write-only encrypted password, safe test route (§3.3, §4.3). |
| AC-09.3–09.4 | Effective defaults, 0–5 distinct 1–90 offsets, atomic save and worker resync (§3.2, §4.3). |
| AC-10.1 | Four settings groups are UI organization; existing privacy/data APIs remain intact. |

## 7. Reminder, gift, and auth behavior that must remain stable

- Keep `serviceRemindersEnabled` per-user consent; neither changing offsets nor editing the global sender silently turns user consent on. Disabled users get no new pending deliveries; turning reminders off continues to cancel pending rows as today.
- Keep the existing worker claim/lease/retry/UNKNOWN semantics and idempotent delivery key `(event_id, occurrence_date, offset_days)`. V2 changes only the allowed offset range and schedule generation. Do not change due-time zone or event recurrence calculations.
- Keep V012 `UserGifts.event_id`, event deletion unlink semantics, Home `/gifts?eventId=...` behavior, user EventTypes ownership, and Privacy Shield. Type rename must not touch gift recipient, event participants, reminders or completion data.
- Keep Better Auth verification/reset email using the existing environment transport under this feature; do not mix auth-account lifecycle emails with event reminder consent.

## 8. Rollout, rollback, and concrete risks

- **Deploy:** apply V013 first; old application remains compatible because legacy events have NULL `event_type_id`, the reminder offset check expands (old 14/7/1 writes still pass), and V008 remains unchanged. Then deploy API/app/worker code using V2; validate Admin role access and test sink before enabling DB-sender sends.
- **Rollback app:** leave V013 and all rows in place; never drop custom type, offset, delivery, or encrypted sender data. Old event code continues to render custom labels stored in `event_type`; old app ignores type IDs. Old reminder code falls back to `[14,7,1]`, so custom offsets pause being maintained until forward fix. Old worker can continue its existing env transport. Record this functional limitation in rollback runbook; no down migration deletes user data.
- **Risk — deployment key absent:** there is no key in the task or verified configuration. Do not invent/read `.env`; deploy must provision a high-entropy 32-byte encryption key through secret management. Until then DB sender is safely paused and existing env fallback remains available. Key loss makes stored ciphertext unrecoverable; back up/rotate the key under ops custody, not in the database.
- **Risk — SMTP provider/revocation:** last-tested status is a configuration readiness indicator, not a guarantee of future delivery; provider revocation/network failure still appears through normal reminder delivery failure state. Never log raw SMTP responses.
- **Risk — Admin layout:** the current app layout redirects `CATALOG_ADMIN`, so the settings route must be moved/shared before AC-09.1 can pass. Do not weaken admin catalog authorization to solve this.
- **Risk — SQL collation/Unicode:** validate normalization and CI unique-index behavior on the target SQL Server collation; migration must fail atomically on index/key errors and must not mutate old event names. Validate lengths in Unicode code points consistently at API boundary.
- **Risk — reminder regeneration cost:** saving offsets may resync all active upcoming events; this follows AC-09.3. Use bounded set-based reads and the existing procedure-backed writes, measure event volume, and avoid one extra DB query per offset/event where practical.
- **Risk — migration naming:** repo currently contains through V012; V013 is the next name at design time. Confirm migration ledger/version on each target immediately before rollout; do not edit/renumber an applied migration.

**Evidence checked:** `AGENTS.md`, `agentignore.md`, `rule.md`, EVT-06 ticket/spec/design, V001/V002/V004/V005/V008/V012, `require-user.ts`, `require-page-user.ts`, app/admin layouts, settings/reminder APIs, reminder planner, worker sender/claim, auth email and DB pool permissions. No `.env` was read. No implementation/DB change or test run was performed.
