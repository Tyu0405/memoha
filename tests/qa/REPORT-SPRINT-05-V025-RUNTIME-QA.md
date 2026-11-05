# Sprint-05 V025 QA Evidence

**NgÃ y:** 2026-11-05 (Asia/Saigon)  
**Káº¿t luáº­n:** PARTIAL â€” chÆ°a sign-off.  
**Build Ä‘Æ°á»£c kiá»ƒm tra:** `AoVjBz_BNaVyLlKKURjJ4`, `http://localhost:3100`.  
**DB:** Test migration/purge cháº¡y trÃªn cÃ¡c database fixture ngáº«u nhiÃªn, riÃªng biá»‡t vÃ  Ä‘Æ°á»£c teardown; chÆ°a xÃ¡c nháº­n migration ledger cá»§a DB thÆ°á»ng trá»±c `memoha_qa_sprint05_974ffb8ee3`.

## Test fixture V025

Lá»‡nh Ä‘Ã£ cháº¡y, exit code **0**; tá»•ng cá»™ng **12/12 PASS**:

```powershell
node --env-file-if-exists=.env.local --import tsx --test --test-reporter=spec tests/db/account-delete-interaction-types.test.ts tests/db/account-delete-retention-cleanup.test.ts tests/unit/user-upload-cleanup.test.ts
```

CÃ¡c test PASS:

1. `self-delete purges InteractionTypes and the user record`
2. `admin-delete purges InteractionTypes and the target user record`
3. `V025 self and admin purge delete InteractionTypes and every linked audit row, preserving unrelated audit`
4. `self and admin phase-two rollback preserve pending accounts and audit, then retry atomically`
5. `user upload cleanup worker cycle deletes the isolated directory and drains its queue`
6. `upload lease first makes deletion wait, then the cleanup worker removes the uploaded directory`
7. `deletion first rejects a later upload before it writes a file`
8. `cleanup queue lease tokens reject stale workers and complete idempotently`
9. `upload lease failure removes a file already written by the request`
10. `user upload cleanup removes the hashed directory and is idempotent`
11. `user upload cleanup rejects a missing shared root so the worker can retry the queued job`
12. `user upload cleanup fails closed for invalid paths, the catalog scope, and a symlink target`

Fixture setup migrates a disposable database to V024, applies the full migration chain, then asserts exactly one `schema_migrations` row for version `025` with a 64-hex checksum. It seeds interaction types and actor/target audit references, checks purge and phase-two rollback/retry, and drops only its generated database in teardown. This is migration evidence for the disposable test DB, **not** a direct query of the persistent QA DB.

The worker-cycle test invokes `processUserUploadCleanup()` once with an isolated upload root and worker DB URL; it verifies the fixture file is deleted and its queue row drained. It tests the worker handler, not the `main.ts` polling loop or a running worker container. The separate lease-race test named above calls `removeUserUploadDirectory()` directly after its lease assertions; that portion is helper coverage, not worker E2E.

The related unit command also passed, exit code **0**, **1/1**:

```powershell
node --import tsx --test --test-reporter=spec tests/unit/upload-storage.test.ts
```

Test: `uploads stay in the project across standalone rebuilds`.

## Read-only HTTP checks on QA build

At `2026-11-05 02:41:23 GMT`, GET checks returned:

| Request | Result |
|---|---|
| `/api/health` | 200, `{"status":"ok"}` |
| `/admin/users?search=qa` | 307 to `/login?redirect=%2Fadmin%2Fusers%3Fsearch%3Dqa` |
| `/admin/feedbacks` | 307 to `/login?redirect=%2Fadmin%2Ffeedbacks` |
| `/api/admin/users` | 401, `UNAUTHORIZED` |
| `/api/admin/feedbacks` | 401, `UNAUTHORIZED` |
| `/api/uploads/00000000-0000-4000-8000-000000000000.png` | 401 |
| `/_next/static/AoVjBz_BNaVyLlKKURjJ4/_buildManifest.js` | 200; build ID asset is served by port 3100 |

The original GET checks establish guest RBAC and unauthenticated upload denial. A follow-up authenticated the isolated QA user through the official email-verification and consent flow; no verification bypass was used. The account is ACTIVE with `app_role=USER`. USER access to `/admin/users` and `/admin/feedbacks` redirected to `/home`; GET `/api/admin/users` and `/api/admin/feedbacks` returned 403 `FORBIDDEN`.

## Authenticated USER follow-up (2026-11-05)

- QA build checks: `http://127.0.0.1:3100/api/health`, `https://localhost:3443/api/health`, and the build-ID manifest each returned HTTP 200. No request was sent to `localhost:3000`.
- Session state: `GET /api/auth/get-session` confirmed the isolated user UUID `761457f6-bb0e-4452-bc85-0f0db4f2ba39`, `emailVerified=true`, `account_status=ACTIVE`, and `app_role=USER`. Session token omitted.
- Onboarding consent was accepted after explicit user approval; the app navigated to `/home`.
- USER page/API authorization: `/admin/users` and `/admin/feedbacks` redirected to `/home`; their corresponding `/api/admin/*` GET requests returned 403 `FORBIDDEN`.
- Feedback modal: the three categories were selectable. A title shorter than 5 characters kept submission disabled with a valid description; a 5-character title enabled submission. A synthetic PNG larger than 5 MB showed the size error. A valid fixture PNG displayed a preview, the remove action cleared it, and a later valid submission showed the thank-you toast and closed the modal.
- Mobile feedback modal opened at the browser's reported 375Ã—844 viewport (the requested 390 px width was clamped by the browser host). Desktop account menu showed â€œThÃ´ng tin tÃ i khoáº£nâ€ and â€œÄÄƒng xuáº¥tâ€ with no â€œCÃ i Ä‘áº·tâ€; mobile presented a separate bottom-navigation â€œCÃ i Ä‘áº·tâ€ entry, and no account-menu trigger was exposed there.
- Screenshot state was inspected inline in the browser tool, but no new image file was saved under `tests/qa/artifacts`; persistent screenshot evidence is still outstanding.
- Two synthetic feedback records were submitted to the isolated QA database. Admin Users/Kanban flows and deletion mutation tests remain pending a `CATALOG_ADMIN` grant; this report is not a sign-off.

## Security limitations and evidence boundaries

- **F-1/F-2:** Disposable fixture tests cover V025 migration ledger presence, deletion of `InteractionTypes`, removal of all audit rows linked as actor or target per PO decision, preservation of unrelated audit, and rollback/retry. Persistent QA DB state is not independently confirmed.
- **F-3:** `compose.prod.yml` mounts the named `uploads-data:/app/uploads` volume on both web and worker (static configuration only). No Docker runtime/container volume verification was possible. The handler-cycle fixture passed; the production Compose worker was not exercised.
- **Multipart without `Content-Length`: NOT VERIFIED.** `src/app/api/uploads/route.ts` calls `request.formData()` before checking `file.size`; the size check therefore occurs after multipart parsing. No authenticated multipart request without `Content-Length` was sent. This remains a security verification gap.
- No mutation was sent to `localhost:3000`. The only new mutations were two synthetic feedback submissions on isolated QA `:3100`; Admin Users/Kanban and account-deletion mutations were not run.

## Evidence files

- DB fixture and migration/purge/rollback/handler tests: `tests/db/account-delete-retention-cleanup.test.ts`
- Interaction-type self/admin tests: `tests/db/account-delete-interaction-types.test.ts`
- Cleanup path/unit tests: `tests/unit/user-upload-cleanup.test.ts`
- Standalone upload persistence unit test: `tests/unit/upload-storage.test.ts`
- V025 migration: `migrations/V025__account_delete_retention_cleanup.sql`
- Upload route: `src/app/api/uploads/route.ts`
- Worker handler and loop: `src/worker/feedback-cleanup.ts`, `src/worker/main.ts`
- Shared volume configuration: `compose.prod.yml`


## Email/Gmail test scope

- **SKIPPED per user's direction.** No further Gmail/email sending, receiving, inbox verification, or other email-dependent tests will be run in this QA continuation. This status is neither PASS nor FAIL.
- The email verification already completed for the isolated QA account is recorded only as setup evidence for that existing account; it is not a passed email acceptance criterion and will not be repeated.
- Resume remaining Sprint-05 checks only on the current approved `:3000` server and only after a valid session and safe QA database are independently confirmed. If an AC requires a new email flow or cannot run without another valid session, record it as SKIPPED/BLOCKED with the reason.
## Environment policy update

- PM relays the user's latest direction: keep only the web server on port 3000; do not start or use additional QA web servers. The earlier `:3100` results above remain historical evidence for build `AoVjBz_BNaVyLlKKURjJ4`; they are not evidence for the current `:3000` runtime.
- Do not run mutations on `:3000` until read-only evidence confirms its database is a dedicated, disposable QA database and not real/demo data. Until that is verified, mutation ACs are BLOCKED; no data has been changed on `:3000` by this QA continuation.
- Gmail/email tests remain **SKIPPED** per the user's direction.
### Follow-up read-only environment check

- Re-read `tests/qa/evidence/cleanup-db-readonly-20261105.json` and independently checked process/listener state. The isolated DB `memoha_qa_sprint05_974ffb8ee3` is ONLINE (DB_ID 9), has one test-domain user and zero non-test-domain users, and its V025 checksum matches the migration source. The preserved database `memoha` is DB_ID 8; the recorded inspection was read-only, with no mutation or drop.
- This evidence does **not** establish that the running app on `:3000` targets the QA DB: the report says no listener on `:3000`, no observed port binding for Node PID 18604, and `port3000ServingBuildId` is `unverified`. Netstat showed no LISTEN on `:3000`, `:3100`, or `:3443` (only a TIME_WAIT connection to `:3000`).
- The project artifact build ID (`AoVjBz_BNaVyLlKKURjJ4`) differs from the isolated artifact ID (`hroK9UqfVOe_69NzmdRTr`); neither is verified as being served on `:3000`. QA mutation checks remain BLOCKED pending a running `:3000` instance with read-only proof of both served build ID and `DB_NAME()` equal to the disposable QA database.
### Cleanup outcome (latest)

- The isolated QA database was subsequently dropped under the user's cleanup approval. I verified `tests/qa/evidence/cleanup-db-drop-20261105.json`: guarded `DROP DATABASE [memoha_qa_sprint05_974ffb8ee3]` exited 0; post-check confirms it is absent and protected `memoha` remains DB_ID 8. No web server was started or restarted.
- Therefore the earlier ONLINE/read-only QA DB snapshot is historical and the database is no longer available. The current port snapshot has no LISTEN on `:3000`; no mutation QA can run until the user explicitly authorizes recreation of a disposable QA DB and fixture, followed by a verified single server on `:3000`.
### User approval update

- The user approved recreating a disposable test database and fixture, with the explicit constraint that no additional web-app environment be created. Developer was asked to restore only the single approved Memoha app on `:3000` if needed, map it to the recreated QA DB, and provide read-only build/`DB_NAME()` proof before any mutation test.
- No server has been started and no QA mutations have run under this approval yet. Email/Gmail tests remain **SKIPPED**.
### Latest runtime direction (pending deployment at that time; superseded by current section below)

- Developer reports that PM authorized deploying the current source to the single existing web server on `:3000`, with the preserved database `memoha` left intact and no mutation QA. The isolated QA DB remains dropped; this does not restore a disposable QA target.
- Developer is checking the correct `:3000` process and will typecheck/build/restart only that server. QA requests are paused until Developer supplies the new HTTP build ID.
- After that, scope is read-only desktop/mobile UI inspection only. No API writes, email/Gmail checks, or database mutations will be performed. This is not a sign-off for the 36 acceptance criteria.
## Current single-server deployment (2026-11-05)

- Recreated only the approved disposable database `memoha_qa_sprint05_974ffb8ee3` (SQL Server `HOANGDN\SQLEXPRESS`, DB_ID 9). Preserved database `memoha` remains ONLINE as DB_ID 8. Read-only evidence: `tests/qa/evidence/qa-db-recreated-identity-20261105.json`.
- V025 is in the QA database migration ledger with checksum `249d35f6e65f4677a7eff75607b3dbbb413f40c082ff8b676f9596b09eeb2ab5`, matching the source. All five configured connections returned `DB_NAME() = memoha_qa_sprint05_974ffb8ee3`, `DB_ID() = 9`.
- The combined setup helper returned exit 1 in its post-migration provisioning check: it rejects the explicit V021 `EXECUTE` grant to `app_catalog` as an unexpected database permission. V025 remained applied; the read-only checks below confirmed all five connections and the migration checksum.
- QA fixture: user ID `761457f6-bb0e-4452-bc85-0f0db4f2ba39`, role `CATALOG_ADMIN`, `emailVerified=true`, state `PENDING_CONSENT`, no consent record yet. This is fixture setup only; no email flow was tested. QA must complete consent through the app before protected-page checks.
- Exactly one standalone Memoha server is running: PID 28728, `http://127.0.0.1:3000`, build ID `rBL0XRbhMewk1JtvzBiw5`. The launcher queried DB identity for each connection, then passed those exact remapped URLs to this PID. No :3100 or :3443 server was started.
- Read-only HTTP checks: `/api/health` returned 200 with `{"status":"ok"}`; `/signup` returned 200; the current build-ID manifest returned 200 and the previous build-ID manifest returned 404. Evidence: `tests/qa/evidence/qa-3000-server-20261105.json`.
- `npm run typecheck` passed (exit 0); `npm run build` passed (exit 0). Unit/config checks passed 9/9: `node --import tsx --test --test-reporter=spec tests/unit/form-data-limit.test.ts tests/unit/user-upload-cleanup.test.ts tests/ops/compose.test.ts`.
- Source inspection confirms desktop sidebar and mobile dock share `navItems`; the mobile dock has no Settings item. Relationship navigation/dashboard labels use `M&#7889;i quan h&#7879;`. `Ng&#432;&#7901;i th&#432;&#417;ng` remains as the relationship-group/category data value. Authenticated desktop/mobile visual inspection and Admin mutations remain unverified; no sign-in was attempted over HTTP. Gmail/email tests remain **SKIPPED** by user direction; there is no Sprint-05 sign-off.
- Build warning remains: dynamic filesystem access in `/api/uploads/route.ts` causes broad standalone tracing. Build still exited 0.
## Read-only QA on the current :3000 build

- Developer evidence reviewed: `tests/qa/evidence/qa-db-recreated-identity-20261105.json` reports DB `memoha_qa_sprint05_974ffb8ee3` (DB_ID 9, ONLINE), V025 checksum match, and all five app connections pointing to that DB; preserved `memoha` is DB_ID 8. Fixture role is `CATALOG_ADMIN`, but account state is `PENDING_CONSENT` with no consent record. `tests/qa/evidence/qa-3000-server-20261105.json` reports one server PID 28728 on `127.0.0.1:3000`, build `rBL0XRbhMewk1JtvzBiw5`, health 200, current build asset 200, and previous build asset 404. These are Developer-generated evidence files; no DB query or write was run by QA in this check.
- Browser UI opened `http://localhost:3000` read-only. `/admin/users` and `/admin/feedbacks` each redirected to `/login?redirect=...` at desktop and mobile viewports. The login page exposed required Email and Password inputs, the password hint (`6–64` characters, Unicode/spaces allowed), and Login/Register/Forgot Password links.
- Desktop CSS viewport was 1440×900 (`documentElement.scrollWidth=1425`, `clientWidth=1440`); mobile CSS viewport was 390×844 (`scrollWidth=375`, `clientWidth=390`). Both had no horizontal overflow. Browser snapshot image metadata reported 1425 px desktop and 375 px mobile while `window.innerWidth` was 1440 and 390 respectively; this capture-width discrepancy is noted.
- No authenticated session was available. Admin Users/Kanban content, account menu, Dashboard/Catalog/Timeline regressions, and USER/Admin role-specific UI could not be inspected. No login was attempted because this endpoint is HTTP and Developer warned not to submit secrets over HTTP; email/Gmail tests remain **SKIPPED**. Screenshots were inspected inline in browser snapshots but were not saved as artifact files.
- No API writes, email actions, or database mutations were performed. **Status: PARTIAL; no sign-off.**
### Read-only case disposition

| Case | Desktop 1440×900 | Mobile 390×844 | Result |
|---|---|---|---|
| Anonymous `/admin/users` | Redirected to login with return path | Redirected to login with return path | PASS |
| Anonymous `/admin/feedbacks` | Redirected to login with return path | Redirected to login with return path | PASS |
| Login form controls/content | Required Email/Password, login/register/forgot links | Same controls/content visible | PASS |
| Horizontal overflow | None | None | PASS |
| Authenticated Admin Users/Kanban, consent/account menu, dashboard/catalog/timeline | No session available | No session available | BLOCKED |

### Execution safety gate before full 36-AC suite

- Reviewed `tests/qa/sprint04-admin-users-feedback.spec.ts` and `tests/qa/playwright.sprint04.config.ts`. The suite signs in by submitting `QA_ADMIN_PASSWORD` to the default HTTP `http://localhost:3000`, directly inserts 12 test users via `AUTH_DATABASE_URL`, and deletes them through Admin API in teardown. The `QA_SPRINT04_DISPOSABLE_DB=1` flag alone does not prove the target.
- QA will not run this flow as-is over HTTP or seed/cleanup until Developer provides an approved authenticated session mechanism that does not transmit passwords over HTTP and a read-only check confirms both app and seed connections target `memoha_qa_sprint05_974ffb8ee3` (DB_ID 9). No changes to the test suite were made in this review.
- Developer was asked to provide the session mechanism. Pending response; current read-only guest-route checks remain the only runtime evidence for this phase.
### Runtime QA pause

- Developer reports a V021 provisioning issue in the current QA fixture. As of this notice, all further UI and mutation QA against `:3000` is paused; the QA database is being kept unchanged.
- Resume only after Developer sends current build/DB mapping evidence and confirms the Admin session is ready. After QA is finished, notify Developer explicitly before they coordinate Security and cleanup.
## Sprint-05 latest test-harness review (2026-11-05)

- Developer reports the same-origin safe harness is ready on the existing `http://localhost:3000`, build `rBL0XRbhMewk1JtvzBiw5`, with DB_ID 9 disposable and DB_ID 8 preserved. No Gmail/email tests are included.
- Static verification: `npx playwright test --config tests/qa/playwright.sprint04.config.ts --list` exited 0 and discovered 7 grouped tests. The config pins `localhost:3000`, defines no `webServer`, remaps the five local test connections to the QA DB, and the spec preflights DB IDs, two consented fixtures, health, and build ID before writing. Admin sign-in is in-process; the password is generated in memory rather than posted over HTTP.
- QA did not run a mutation. Static inspection found `uploadsRoot()` derives from the app process working directory; the checked launcher sets the working directory to the repository root, and the repository `uploads/` directory already contains two user-hash directories. The actual working directory/root of PID 28728 is not yet independently confirmed as QA-only. The feedback/upload tests would write an image, so those tests remain paused pending Developer confirmation of the live upload root and safe cleanup scope. No files were read from the existing upload directories.
- Gmail/email remains **SKIPPED** by user direction. No sign-off.

## Latest Sprint-05 suite attempt (preflight stopped safely; 2026-11-05 05:54 UTC)

- Command: `$env:QA_SPRINT04_DISPOSABLE_DB='1'; npx playwright test --config tests/qa/playwright.sprint04.config.ts`. Exit code **1**: **1 failed at preflight, 6 not run**. The failure happened in `verifyQaDatabase` before password rotation, test-account inserts, sign-in, HTTP mutations, uploads, or email. The Playwright error context and trace are under `test-results/sprint04-admin-users-feedb-fbe68-t-reach-admin-pages-or-APIs/`.
- The suite's read-only preflight confirmed all five test connection strings resolve to `memoha_qa_sprint05_974ffb8ee3` (DB_ID 9) and the preserved `memoha` is DB_ID 8 / ONLINE. A separate read-only query found both expected fixtures ACTIVE, email-verified, and at the expected roles, but each has **zero** `TERMS_AND_PRIVACY v1.0 GRANTED` records. This contradicts the latest handoff claim that both fixtures are consented; preflight correctly refused to proceed.
- No credentials, passwords, cookies, or tokens were recorded. No mutation was performed by QA; DB_ID 8 was not modified. Evidence: `tests/qa/evidence/sprint05-suite-preflight-failure-20261105-055423.json`.
- Next gate: restore the consent state through the approved onboarding flow for the existing Admin fixture and obtain explicit authorization before consenting the separate synthetic USER fixture. Do not bypass consent with direct SQL. Gmail/email tests remain **SKIPPED**; no sign-off.

## Consent authorization decision (2026-11-05)

- Asked whether to grant consent for the separate synthetic USER fixture through the official onboarding flow on disposable DB_ID 9. The user selected **Keep test paused**. No consent was submitted or inserted. Do not attempt role-protected E2E until the user explicitly reopens this gate.
- Current status remains **PARTIAL / NOT SIGNED OFF**: the safe preflight failure is the only execution result; 6 test groups did not run. The report and evidence file above document the failure. Gmail/email remains **SKIPPED**.

## Correction to the 05:54 preflight interpretation (2026-11-05 06:14 UTC)

- Developer supplied `tests/qa/evidence/qa-consent-rls-readonly-20261105.json`. Review confirms that the earlier unscoped `ConsentRecords` query returned zero because TenantAccess RLS had no per-user `SESSION_CONTEXT`; the prior report's claim that both fixture consent records were absent was a **false negative**. With `withUserContext(user_id)`, the Admin and synthetic USER fixtures each have one `TERMS_AND_PRIVACY/v1.0 GRANTED` row. The 05:54 run still correctly stopped before writes, but the reason is the stale/unscoped preflight check, not missing records.
- Developer also supplied `tests/qa/evidence/qa-uploads-root-isolation-20261105.json`. The actual root for PID 28728 is `D:\Project_hoangdn\memoha\uploads`, with two existing hash directories; the Admin and USER fixture hash directories are absent. The harness verifies its fixture paths are new before writes and removes only newly created ephemeral fixture directories after the suite, retaining existing directories. This is path-level fixture isolation under the shared root, not a separate uploads root; QA reviewed Developer evidence and did not read existing upload contents.
- The current harness now reads consent under the proper tenant context but deliberately refuses before writes unless `QA_ALLOW_SYNTHETIC_CONSENT=1`. If authorized, it creates 12 ephemeral users and submits consent through the official onboarding endpoint. The user chose **Keep test paused**; QA has not rerun the suite or set this flag. No further consent, database, HTTP, or upload mutation was performed. Gmail/email remains **SKIPPED** and there is no sign-off.
- Corrected evidence: `tests/qa/evidence/sprint05-preflight-correction-20261105-061442.json`. It supersedes the consent interpretation (not the recorded command exit) in `sprint05-suite-preflight-failure-20261105-055423.json`.


## Current :3000 suite attempt status (2026-11-05)

- The available artifact sprint05-runtime-suite-non-rbac-20261105.txt records a six-test non-RBAC subset, not the complete seven groups / 36 AC. Exit 1: one failed, five did not run. S04-USR-01..08 typed the synthetic search term, then timed out after 180 seconds waiting for an exact email text locator. The failure screenshot visibly shows the query and the matching synthetic user row/email. This is partial visual evidence for search only; it does not pass the test or cover the drawer, filters, pagination, or other AC.
- The test teardown's 12 synthetic-user deletes failed with ECONNREFUSED on localhost:3000. Developer relayed a read-only snapshot of 14 @example.test users; QA did not independently recheck that count. Keep DB_ID 9 intact for Security; no cleanup was performed.
- A read-only process check found no listener on :3000, :3100, or :3443. Standalone PID 29868 remains but has no observed listener. No playwright test runner is active. Playwright-named Node processes matched MCP service CLIs; they were left running.
- Status remains PARTIAL / no sign-off. Gmail/email tests remain SKIPPED. :3000 must be restored with DB_ID 9 mapping before runtime QA can resume; no additional web server was started.

Evidence: tests/qa/evidence/sprint05-process-status-20261105.json, tests/qa/evidence/sprint05-runtime-suite-non-rbac-20261105.txt, and test-results/sprint04-admin-users-feedb-720cb-on-search-and-detail-drawer/test-failed-1.png.
