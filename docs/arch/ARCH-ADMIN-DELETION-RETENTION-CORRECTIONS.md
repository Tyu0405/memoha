# ARCH: Admin deletion retention corrections (V025)

**Status:** contract proposal for Developer; no source code, migration, or database changed by this work.
**Scope:** Security Review 2026-11-05 findings F-2 and F-3 only. V024 is treated as already applied per handoff; implement a forward-only V025 correction rather than editing V016/V024. The review separately reports F-1 High; it is outside this scoped decision and remains open.

## 1. Evidence and current behavior

- migrations/V016__admin_account_management.sql creates AdminAuditLog.admin_id NOT NULL with FK_AdminAuditLog_Admin using default NO ACTION. target_id has no FK and is also NOT NULL. reason and metadata_json can carry free text.
- migrations/V024__feedback_and_admin_users.sql records the Admin deletion audit in phase 1, then deletes the target user in phase 2. Self-delete is dbo.RequestAndDeleteAccount; Admin deletion is dbo.AdminDeleteAccount. Both purge paths currently omit AdminAuditLog cleanup. Their phase-2 catch rolls back and returns PENDING.
- src/server/uploads/storage.ts stores user files at uploads/<lowercase SHA-256(userId)>/; src/app/api/uploads/route.ts writes UUID-named image files there. There is no DB registry for gift images. The V024 cleanup queue only tracks feedback attachment keys. Catalog uploads use a separate fixed directory and must never be removed by account deletion.
- docs/privacy-policy.vi.md is an unpublished draft. It says whole-account deletion removes account data, but leaves primary/log/backup retention as [CẦN CHỐT]; it does not describe the audit record or delayed physical upload cleanup.

## 2. F-2 decision: purge all audit rows linked to the deleted account

PO chose “Xóa toàn bộ (khuyến nghị)”: when an account is purged, delete every AdminAuditLog row where that account was the actor or target. Do not retain a minimized event, and do not introduce an audit-retention duration or legal basis.

V025 does not need to alter the V016 AdminAuditLog schema. Keep admin_id NOT NULL and FK_AdminAuditLog_Admin with its current NO ACTION behavior. The FK is safe when both purge procedures delete linked audit rows before deleting dbo.[user].

V025 must also delete legacy audit rows whose target_id has no matching dbo.[user] row. target_id has no FK, so an older account purge may have left these rows behind. Preserve audit rows tied to accounts that still exist.

Update dbo.AdminDeleteAccount and dbo.RequestAndDeleteAccount in V025. In each phase-2 purge transaction, before DELETE dbo.[user], execute the equivalent of:

    DELETE dbo.AdminAuditLog
    WHERE admin_id = @purged_user_id OR target_id = @purged_user_id;

This removes actor-linked and target-linked rows, including reason, metadata_json, and the DELETE_ACCOUNT event targeting the account being purged. No audit fields about that account survive. Rows not involving the purged account remain unchanged.

For Admin deletion, phase 1 may continue to write its audit event once when the account first enters DELETION_PENDING. Phase 2 deletes the event along with every other audit row linked to the target, in the same transaction as the rest of the purge. If phase 2 rolls back, both the account and audit rows remain; a retry executes the same DELETE safely and commits them together. Do not duplicate the phase-1 event on retry. Self-delete applies the same audit-row predicate in its phase-2 transaction.

Keep the self-delete, Admin self-action, and last-admin guards unchanged. Admin self-delete remains unsupported through the Admin endpoint; any self-delete route that is later authorized must use the same purge procedure semantics.

## 3. F-3 decision: queue deletion of the whole per-user upload directory

Do not add a file-by-file registry: all legacy and current user uploads share one per-user directory, so a directory-level job also catches unreferenced/orphaned files. V025 adds dbo.UserUploadCleanup, separate from FeedbackAttachmentCleanup:

- id uniqueidentifier PK; user_hash char(64) NOT NULL UNIQUE; attempt_count int NOT NULL DEFAULT 0; available_at datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(); locked_until datetime2(3) NULL.
- CHECK the hash is exactly 64 lowercase hexadecimal characters (DATALENGTH(user_hash)=64 and binary-collation validation); no user ID, email, URL, or image bytes in the queue.
- Add an index for (available_at, locked_until, id).
- Add owner-executed enqueue/claim/complete procedures. Claim uses READPAST, UPDLOCK, ROWLOCK with a lease, matching the V024 cleanup pattern. Worker role receives EXECUTE only; deny direct DML to runtime/auth/worker. Queue rows have no FK to dbo.[user], so they survive account purge.

In both account purge procedures, before deleting the user row and within phase 2, enqueue one row keyed by the SHA-256 of the stored canonical user ID, using the same UTF-8/ASCII UUID bytes as Node's createHash("sha256").update(userId).digest("hex"). Use insert-if-absent/unique-key handling so retries do not duplicate work. Keep this enqueue in the same transaction as the DB purge: rollback must roll back both; retry then recreates the job. A self-delete and an Admin deleting another account follow identical upload cleanup semantics.

The existing /api/uploads user-scope write has a deletion race if it authenticates, then writes after phase 1 and after the directory worker has already run. Close it with a short DB upload lease:

1. For user-scope uploads only, begin a SQL transaction and call an owner-executed dbo.AssertActiveUserUpload procedure that checks SESSION_CONTEXT('user_id') equals the canonical user ID and reads the account row with HOLDLOCK; hold that shared row lock until the file write completes and the transaction commits.
2. Write the bounded file while holding the lease; on write/commit failure, roll back and best-effort unlink the just-written file. Clear session context on success/error.
3. AdminDeleteAccount phase 1's update and RequestAndDeleteAccount's pending transition serialize against that row lock. If upload wins, deletion queues cleanup after the write; if deletion wins, upload sees non-ACTIVE and writes nothing. Catalog-scope uploads do not use the user directory and are unaffected.

Worker contract:

- Extend the existing cleanup worker loop to claim UserUploadCleanup jobs as well as feedback-file jobs; delete only uploads/<validated-64-hex-hash> under the same configured uploadsRoot() used by the web app.
- Resolve and verify the target is a direct child of the canonical uploads root; reject malformed hash, root itself, symlink/reparse-point target, and any path escape. Do not traverse a symlink. Remove ordinary files/directories recursively without following links. Treat ENOENT as success; on filesystem error, release with bounded backoff and alert on oldest-job age/repeated failure. Completion must be idempotent.
- Explicitly exclude the reserved catalog upload directory (SHA-256("catalog")). Never log the account ID or public image URL.
- Verify the production volume is the same durable uploads volume mounted by the worker. Queueing alone cannot erase a copy from an unattached volume or backup.

One-time recovery for files left by deletions that happened before V025: deploy the upload lease first, temporarily disable user-scope uploads, obtain hashes for every extant account (including DISABLED and DELETION_PENDING), enumerate direct 64-hex directories under the uploads root, exclude the catalog hash, and enqueue directories whose hash has no extant account. Then re-enable uploads and drain the queue. Also enqueue all existing DELETION_PENDING users during V025 backfill. This is necessary because their account IDs are no longer available after a completed purge. Do not remove directories during SQL migration.

## 4. API, migration and verification handoff

### V025 rollout

- Add V025__account_delete_retention_cleanup.sql; do not rewrite applied V016/V024. Validate the V016 AdminAuditLog schema and V024 procedure/table shape, then fail closed on mismatch. Do not alter AdminAuditLog columns or its NO ACTION FK. Delete legacy audit rows whose target_id no longer exists in dbo.[user]. Replace both purge procedures so they delete all audit rows for the purged actor or target before deleting dbo.[user], and add the user-upload queue/procedures/grants. Keep V024's feedback attachment cleanup behavior intact.
- Deploy upload lease support and the combined worker before enabling account deletion against the new contract. Backout is forward-fix only: keep the existing AdminAuditLog schema and queued upload jobs; do not drop unprocessed queue rows. If app rollback is needed, leave the worker enabled to drain jobs.

### API semantics

- Keep existing self-delete and Admin-delete endpoints/guards. Add storageCleanup: "PENDING" to the success response after the database purge commits, because physical file deletion is asynchronous; retain status: "DELETED" to mean the account/database purge succeeded. If phase 2 fails, preserve existing 202 { status: "PENDING", accountStatus: "DELETION_PENDING" } semantics and include storageCleanup: "PENDING" (the retry may not yet have committed its upload job). Do not return queue key/hash.
- Do not return success until the upload job is durably committed with the account purge. A worker failure must not restore the account; report/alert internally.

### Developer tests

1. V025 migration over a V024-shaped DB leaves AdminAuditLog.admin_id NOT NULL and FK_AdminAuditLog_Admin at NO ACTION, deletes historical target-linked rows for already-deleted users, preserves unrelated audit rows, and installs both corrected purge procedures and the upload queue.
2. Admin purge and self purge with audit rows for the user as actor, target, and both: the FK does not block deletion; all rows matching admin_id or target_id for that user are deleted (including reason/metadata and the phase-1 DELETE_ACCOUNT row); unrelated audit rows remain. A phase-2 rollback preserves account and audit rows; retry deletes linked rows once with the account. Last-admin and self-action guards remain unchanged.
3. Both purge paths enqueue exactly one canonical user-hash job; P2 rollback leaves neither deleted user nor upload job; retry commits both. Existing DELETION_PENDING rows are backfilled.
4. Worker removes all files in a user directory, including old unreferenced images; missing directory succeeds; transient filesystem failure retries; malformed hashes, traversal, symlinks and catalog directory cannot be removed; another live user's folder remains untouched.
5. Race test: upload lease first -> deletion waits then queues the directory; deletion first -> upload rejected without a file. Include write/commit failure cleanup and concurrent uploads under shared row locks.
6. API tests cover Admin and self-delete response semantics and prove no raw user ID/hash is returned. Ops test confirms queue age/failure alert and web/worker share the persistent volume.

## 5. Privacy-policy and backup status

The PO decision for audit data is final for this contract: purge all AdminAuditLog rows linked to the deleted actor or target in the same account-purge transaction. Do not retain a minimized audit event and do not add an audit-retention period or legal basis. The V016 schema can stay unchanged because each purge removes matching rows before deleting the user.

The existing docs/privacy-policy.vi.md draft is unpublished and still marks primary-data, log, and backup retention as [CẦN CHỐT]. This F-2 decision does not set a backup retention schedule. F-3 cleanup removes the per-user directory from the active uploads volume asynchronously; it does not prove deletion from backup copies. Keep backup erasure timing and policy wording unresolved until the existing privacy/backup decision is made; do not claim immediate or complete backup erasure.


