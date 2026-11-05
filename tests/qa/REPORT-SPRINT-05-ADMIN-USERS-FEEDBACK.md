# Sprint-05 QA Report — Admin Users, Feedback & RBAC

**Report date:** 2026-11-05 (Asia/Saigon)  
**Latest HTTP Date:** 2026-11-04 17:01:46 UTC  
**Result:** PARTIAL — no sign-off.  
**Scope:** 36 ACs from the Admin Users/Feedback PRD, UIUX and Architecture/API specs.

## Runtime evidence

| Check | Result |
|---|---|
| Server health | PASS — `GET http://localhost:3000/api/health` returned HTTP 200, `{"status":"ok"}`. |
| Build identity | UNVERIFIED — local `.next/BUILD_ID` is `jQJqdGY0F8UYz75eYy83Z`, but it cannot be tied to the responding server process. |
| Guest page guard | PASS — `/admin/users?search=qa-sprint05` and `/admin/feedbacks` returned 307 to `/login?redirect=<original path>`. |
| Guest API guard | PASS — `GET /api/admin/users` and `GET /api/admin/feedbacks` returned HTTP 401 JSON `code=UNAUTHORIZED`. |
| USER page guard | PASS — the existing signed-in Demo User browser session navigated to both admin pages and was redirected to `/home`. |
| USER API guard | PASS — list/detail/status/delete user calls and list/detail/note/attachment feedback calls, including mutations against a synthetic nonexistent UUID, all returned HTTP 403 JSON `code=FORBIDDEN`. No fixture or real record was changed. |
| Feedback modal, USER session | PARTIAL — sidebar opens the modal; default is Lỗi hệ thống, all three categories are present, title advertises 5–120, description 10–2000 with a live counter, image input accepts PNG/JPEG/WEBP and UI says max 5 MB, submit is disabled while empty. At CSS viewport 390×844 the dialog bounds were x=16, y=33.8, w=343, h=776.5; it stayed within the viewport and had no horizontal document overflow. Screenshot was captured inline in this conversation. |
| Database/migration | UNVERIFIED — Docker Desktop engine was unavailable; `sqlcmd -S localhost -E ...` exited 1 because no default ODBC driver/DSN was registered. I did not inspect `.env.local` or run a migration. The developer-reported V024/migration/RLS/procedure state is not independently confirmed. |
| Playwright | Discovery only: `npx playwright test --config tests/qa/playwright.sprint04.config.ts --list` exited 0 and listed 7 flows. No E2E flow was executed. |

## AC trace

Statuses reflect only observed runtime evidence. **NOT RUN** does not mean a product failure.

| AC | Status | AC | Status | AC | Status |
|---|---|---|---|---|---|
| AC-01.1 | NOT RUN | AC-01.2 | NOT RUN | AC-02.1 | NOT RUN |
| AC-02.2 | NOT RUN | AC-02.3 | NOT RUN | AC-02.4 | NOT RUN |
| AC-03.1 | NOT RUN | AC-03.2 | NOT RUN | AC-04.1 | NOT RUN |
| AC-04.2 | NOT RUN | AC-04.3 | NOT RUN | AC-04.4 | NOT RUN |
| AC-05.1 | NOT RUN | AC-05.2 | NOT RUN | AC-05.3 | NOT RUN |
| AC-06.1 | PASS | AC-06.2 | PARTIAL | AC-06.3 | PARTIAL |
| AC-07.1 | PARTIAL | AC-07.2 | PARTIAL | AC-07.3 | PARTIAL |
| AC-08.1 | NOT RUN | AC-08.2 | NOT RUN | AC-08.3 | NOT RUN |
| AC-09.1 | NOT RUN | AC-09.2 | NOT RUN | AC-09.3 | NOT RUN |
| AC-10.1 | NOT RUN | AC-10.2 | NOT RUN | AC-10.3 | NOT RUN |
| AC-11.1 | NOT RUN | AC-11.2 | NOT RUN | AC-11.3 | NOT RUN |
| AC-12.1 | PASS | AC-12.2 | PASS | AC-12.3 | PASS |

**Totals:** 4 PASS, 5 PARTIAL, 27 NOT RUN. No FAIL result is asserted. Catalog/Dashboard/Spacing regression suites were not run.

## Blocker and prepared assets

Mutation tests were withheld because the suite seeds accounts directly in the configured auth DB and deletes those fixtures through the Admin API, while DB identity/isolation is unverified and the active browser session is USER-only. This protects the existing Demo User data.

- Matrix: `tests/qa/TEST-MATRIX-ADMIN-USERS-FEEDBACK.md`
- Playwright flows: `tests/qa/sprint04-admin-users-feedback.spec.ts`
- Config: `tests/qa/playwright.sprint04.config.ts`
- Prior spec conflicts are recorded in the matrix (7-vs-6 user table columns; dropdown-vs-radio feedback category; account deletion procedure name).

**Unblock:** provide the standalone server backed by a dedicated isolated QA database, plus an authenticated QA Admin browser session. Then run all 36 ACs, mutation and regression suites, and save desktop/mobile evidence before deciding sign-off.





## Follow-up after Developer build

PM reports that Developer is updating the account menu in this same checkout: remove “Cài đặt” and retain “Thông tin tài khoản” and “Đăng xuất”. **Pending, not verified.** After the fresh build is announced, re-check these exact entries on desktop and mobile, then capture the Admin Users/Feedback UI evidence against that build.

## Security-review update (received from PM; QA has not independently reproduced)

Nguồn: `C:\Users\Admin\OpenBot\Shared\security-reports\memoha-admin-users-feedback-security-review-2026-11-05.md` (source-only review; no DB/runtime verification).

- **F-1 High — account purge may remain `DELETION_PENDING`:** review reports both Admin-delete and self-delete omit `InteractionTypes` cleanup before deleting the user; FK rejection can roll back purge after session revocation. Developer is preparing a corrective migration. Do not sign off account deletion from HTTP 202/build evidence; require an isolated QA fixture with generated InteractionTypes and verify purge completed in DB after migration.
- **F-2 Medium — Admin audit FK:** `AdminAuditLog.admin_id` may block purging an Admin with audit rows. SA is deciding the retention/actor-link policy; deletion of Admin accounts remains unverified until that is resolved and runtime-tested.
- **F-3 Medium — user-uploaded gift images:** account purge reportedly does not enqueue/remove gift image files from the user-owned upload directory. SA/Developer decision and cleanup verification are pending.

These source-review findings are **not counted as runtime failures** in the AC table. They are blockers for deletion sign-off and must be closed with migration/retention decisions plus isolated DB evidence. The existing DB-isolation blocker still applies; QA has paused requests to `localhost:3000` for the Developer build/restart and will not run mutation tests against unverified data.

## Coordination update (Developer, pending isolated QA environment)

Developer requested that QA keep mutation tests paused and avoid `localhost:3000` and the shared DB while V025 and regression coverage are prepared. QA will resume only after receiving the isolated QA endpoint and build identity; account deletion still requires DB-level proof of completed purge, not HTTP 202 alone. No test or DB action was performed after this request.
