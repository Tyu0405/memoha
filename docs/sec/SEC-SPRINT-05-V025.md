# Memoha Sprint-05 V025 Security Gate

Date: 2026-11-05 12:01 Asia/Saigon
Status: PARTIAL — Sec-Signoff withheld pending authenticated QA and worker/runtime checks.

## Scope and safety

Reviewed the current V025 deletion, upload, authorization, and multipart-limit source/config. Checked only the approved `http://localhost:3000` runtime. No database connection, mutation request, deletion, email/Gmail test, or request to `:3100` was made. Project instructions require the single web server on `:3000` and read-only DB identity confirmation before mutation; the preserved DB is `memoha` (DB_ID 8), while the current server evidence maps it to disposable `memoha_qa_sprint05_974ffb8ee3` (DB_ID 9).

## Runtime evidence from the prior QA checkpoint (not a current-state claim)

I independently checked:

- `GET /api/health` → 200.
- Current manifest `/_next/static/rBL0XRbhMewk1JtvzBiw5/_buildManifest.js` → 200; retired `AoVjBz_BNaVyLlKKURjJ4` manifest → 404. This confirms the current build ID is served at `:3000`.
- Anonymous `GET /api/admin/users`, `/api/admin/feedbacks`, `/api/admin/accounts`, and a synthetic nonexistent `/api/uploads/<uuid>.png` → 401.
- QA’s read-only identity evidence contains `databaseName=memoha_qa_sprint05_974ffb8ee3`, DB_ID 9, and server PID 28728/build `rBL0XRbhMewk1JtvzBiw5`/port 3000/DB_ID 9. The same artifact records the protected `memoha` as DB_ID 8. I parsed only allowlisted identity/build fields; I did not open `.env*` or connect to SQL.
- Docker Engine is available (`docker info` returned 29.8.2), but `docker ps` lists only `memoha-local-mailpit-1`; no Memoha web or worker container is running. Compose upload-volume wiring is therefore static-only evidence.

Commands were read-only `curl.exe --noproxy "*"` GET requests, `docker info --format '{{.ServerVersion}}'`, and `docker ps --format ...`. No tests were run by Security.

## Gate results

| Gate | Result | Evidence and limit |
|---|---|---|
| F-1 — purge `InteractionTypes` | PASS at source/disposable-fixture level | V025 purge and tests `tests/db/account-delete-interaction-types.test.ts:79-96` and `tests/db/account-delete-retention-cleanup.test.ts:162-175`. QA’s saved V025 runtime report records the disposable fixture suite at 12/12 PASS; it is QA-reported, not rerun by Security. |
| F-2 — audit retention and purge | PASS at policy/source/disposable-fixture level | PO retention decision in `docs/arch/ARCH-ADMIN-DELETION-RETENTION-CORRECTIONS.md:13-28`; V025 removes rows where the purged account is actor or target and tests preserve unrelated audit rows plus rollback/retry (`tests/db/account-delete-retention-cleanup.test.ts:162-206`). No account deletion was exercised on the live server. |
| F-3 — shared upload root and cleanup retry | PASS at source/config/fixture level; runtime pending | Web and worker both declare `uploads-data:/app/uploads` (`compose.prod.yml:66-67,94-95`); helper fails closed if root is absent and validates hash/path/symlink (`src/server/uploads/cleanup.ts:7-31`); worker retains failed jobs for retry (`src/worker/feedback-cleanup.ts:21-37`). QA records one handler-cycle fixture pass, not a running worker/Compose-container test. `docker ps` confirms no Memoha worker container is present now. |
| RBAC | PASS at static and anonymous-runtime level; authenticated gate pending | `requireActiveActor` checks verified email, ACTIVE account and recognized role; role-specific guards reject mismatches (`src/server/auth/require-user.ts:6-27`). Admin APIs call `requireCatalogAdmin` (`src/app/api/admin/users/route.ts:5-8`, `src/app/api/admin/feedbacks/route.ts:5-8`). Current anonymous API requests returned 401. No current-build authenticated USER→403 or CATALOG_ADMIN allowed-read check is recorded. |
| Upload role/ownership boundary | PASS at source level; authenticated gate pending | POST allows `scope=catalog` only for `CATALOG_ADMIN`, otherwise only `USER`, and selects separate directories (`src/app/api/uploads/route.ts:13-57`). Personal GET requires `USER` and resolves the directory from the authenticated user (`src/app/api/uploads/[name]/route.ts:8-17`); catalog GET requires an active actor (`src/app/api/uploads/catalog/[name]/route.ts:8-16`). Current anonymous synthetic upload GET returned 401. No authenticated scope-mismatch or cross-user ownership test was run. |
| Multipart cap without `Content-Length` | PASS at parser source/unit-fixture level; route/runtime pending | `readBoundedFormData()` counts streamed bytes and cancels once over the cap (`src/server/uploads/form-data.ts:8-40`); unit case covers over-limit multipart with no Content-Length (`tests/unit/form-data-limit.test.ts:5-23`). QA records 9/9 for the latest parser/cleanup/Compose unit/config set, but no authenticated request was sent through the live route/proxy. No runtime 413/no-write evidence. |

F-1/F-2 fixture/migration evidence and server/DB identity are QA artifacts; their status is separated from Security’s source review and read-only HTTP probes. Later RLS-aware evidence confirms one granted consent row for each existing base fixture; the earlier zero-count result was a false negative. Consent for 12 ephemeral suite users is a separate setup step and is covered by the later authorization checkpoint. No credentials were requested or shared in chat.

## Remaining gates before Sec-Signoff

1. Current-build authenticated USER and CATALOG_ADMIN checks: USER denied admin pages/APIs and catalog-scope uploads; CATALOG_ADMIN allowed admin reads and denied personal-scope uploads; validate per-user upload ownership using disposable fixtures.
2. Authenticated over-cap multipart request without `Content-Length` through the `:3000` route/proxy; record response (expected 413) and confirm no file/DB row was written.
3. Running Compose worker/container verification of shared volume and account-upload cleanup. Current `:3000` app is standalone and Docker currently has no Memoha worker container; do not start a second web server.

No DAST sign-off is issued. At this initial checkpoint the QA DB identity was confirmed by QA evidence, while authenticated sessions were not yet available to Security. Later status and restore/cleanup reports are recorded below. Keep `memoha` DB_ID 8 untouched. Gmail/email tests remain SKIPPED by direction.

## Evidence references

- `tests/qa/REPORT-SPRINT-05-V025-RUNTIME-QA.md`
- `tests/qa/evidence/qa-db-recreated-identity-20261105.json`
- `tests/qa/evidence/qa-3000-server-20261105.json`
- Source/test references listed in the gate table above.

## QA hold — post-V021 fixture fix required (2026-11-05)

QA/Tester reports that it has run no UI or mutation tests and that `:3000` QA is paused until Developer completes the V021 fixture fix, reconfirms the served build/DB mapping, and confirms consented Admin/USER session readiness. I will not make further requests to `:3000` or the DB during this hold. My earlier read-only checks (health 200, build `rBL0XRbhMewk1JtvzBiw5` manifest 200, prior build manifest 404, anonymous API/upload GETs 401) remain evidence for the timestamp of that check; treat the current build and DB mapping as needing post-fix reconfirmation.

Static config read confirms `tests/qa/playwright.sprint04.config.ts` targets `QA_BASE_URL`, `BASE_URL`, or defaults to `http://localhost:3000` and defines no `webServer`, so QA can reuse the existing origin after unpause. No test was executed by Security. Authenticated RBAC/upload checks, multipart route 413/no-write, and Compose worker runtime remain pending. No Sec-Signoff.

Unblock: Developer supplies post-fix build and DB mapping evidence and confirms consented QA USER/CATALOG_ADMIN sessions are ready.

## Post-fix handoff and independent checks (2026-11-05)

Developer reports the V021 fixture issue is resolved and handed off current `:3000` build `rBL0XRbhMewk1JtvzBiw5`, port/PID mapping, all five QA app connections on disposable `memoha_qa_sprint05_974ffb8ee3` DB_ID 9, preserved `memoha` DB_ID 8, and ACTIVE/email-verified/consented USER and CATALOG_ADMIN fixtures. I independently re-read only the allowlisted identity/role/consent fields in the three evidence JSON files and rechecked read-only HTTP: `/api/health` 200, current build manifest 200, previous build manifest 404; anonymous admin APIs and synthetic upload GET remain 401.

Security ran only the in-memory parser unit test:

```powershell
node --import tsx --test --test-reporter=spec tests/unit/form-data-limit.test.ts
```

Result: **2/2 PASS**. The over-cap stream without `Content-Length` is rejected and cancelled before parse; a bounded multipart request is parsed. This does not establish live route/proxy 413 behavior.

The existing Playwright suite’s preflight checks the exact QA DB identity, build ID, and consented role fixtures before setup. Its `beforeAll` rotates the QA Admin fixture credential and creates test users; `afterAll` deletes those users. QA has been asked to resume 36 AC and Security requested confirmation that no conflicting data-changing cases are running. Until the execution window is confirmed, no authenticated request, upload, account mutation, or new write is sent to `:3000`/DB_ID 9. Main DB_ID 8 remains untouched.

**Current gate: PARTIAL — no Sec-Signoff.** Build/DB/fixture readiness is confirmed by Developer evidence and a read-only identity-field check. Guest guards and the parser unit test pass. Authenticated USER/Admin and upload role/ownership probes, route-level multipart without `Content-Length`, and Compose worker runtime remain pending the QA coordination response. The auth test harness targets the existing `:3000` origin and defines no `webServer`; no second web server was created.

## Latest coordination checkpoint (2026-11-05)

PM reports that Developer has restored the disposable QA fixtures (USER and CATALOG_ADMIN) to ACTIVE, email-verified, consent-granted state on DB_ID 9 and invited QA to resume the 36 AC suite on the single `:3000` service. This fixture readiness is teammate-reported; I did not inspect credentials, establish a session, or query the database in this checkpoint. My read-only `GET /api/health` and `GET /signup` checks returned 200. No authenticated or mutating request was sent.

I re-read the upload POST, personal/catalog GET handlers, active-role guard, bounded multipart reader, cleanup worker handler, and Compose mounts. Static review confirms role/scope checks precede file creation, personal GET resolves only the authenticated user's hashed directory, catalog GET requires an active actor, and multipart bytes are counted/cancelled before `formData()` parsing even when `Content-Length` is absent. Both Compose services still declare `uploads-data:/app/uploads`. No new source finding was confirmed in these reviewed paths. This does not prove current live route behavior or a running shared-volume worker.

QA is currently marked `working` in OpenBot, and no explicit no-overlap window has been received. Authenticated role/ownership probes and route-level over-limit multipart/no-write probes remain paused to avoid colliding with QA's 36 AC mutations. Before any write probe, independently recheck current build and DB_ID 9 identity, then use only synthetic fixtures and verify cleanup. Compose worker runtime remains unverified. Status remains PARTIAL; no Sec-Signoff.
## QA execution hold and upload-root constraint (2026-11-05)

QA/Tester reports that there were no tests or DB/upload mutations running before the latest go-ahead, and is now starting the 7-test / 36-AC Playwright suite against the existing `:3000` service after DB/build/fixture preflight. Scope is reported as disposable DB_ID 9; DB_ID 8 and Gmail/email tests remain untouched/skipped. I am holding all authenticated probes until QA reports completion and cleanup.

QA also reports that `uploadsRoot()` depends on the server process current working directory; the known launcher uses the repository root, and that root already contains two user-hash directories. The live PID's actual upload root has not yet been confirmed. Treat the safety/ownership of those existing directories as **unverified**. Do not run upload mutations or cleanup against that root until Developer confirms the live path and QA fixture isolation. This is an operational validation blocker, not a confirmed vulnerability. Current Sec-Signoff remains withheld.
## QA preflight failure and consent-count correction (2026-11-05)

QA/Tester reports the 7-test Playwright attempt exited 1 at the read-only consent preflight: one failed, six did not run. The initial zero-consent result was an RLS false negative: that query omitted `SESSION_CONTEXT`. The later RLS-aware read-only evidence reports one `TERMS_AND_PRIVACY v1.0 GRANTED` row for each existing base USER and CATALOG_ADMIN fixture. Treat consent as present for those two fixtures; the preflight failure does not establish a consent defect. QA reports the attempt stopped before setup and made no password rotation, seeding, sign-in, HTTP mutation, upload, or email. Evidence: `tests/qa/evidence/sprint05-suite-preflight-failure-20261105-055423.json`, `tests/qa/evidence/qa-consent-rls-readonly-20261105.json`, `tests/qa/evidence/sprint05-preflight-correction-20261105-061442.json`, and `tests/qa/REPORT-SPRINT-05-V025-RUNTIME-QA.md`.

At this checkpoint, QA and Security kept testing paused. Do not create or alter consent through SQL. The suite's consent flow for 12 ephemeral synthetic test users is a separate operation from the existing fixtures' consent state; see the later authorization checkpoint below. Before any upload mutation, confirm the live `uploadsRoot()` and limit creation/cleanup to new fixture hash directories. Status: PARTIAL; no Sec-Signoff.
## Security test authorization hold (2026-11-05)

The user selected “Keep testing paused” when asked whether QA may complete in-app consent onboarding for the two synthetic fixtures on DB_ID 9. No consent action was performed. Security will not run authenticated or upload probes without renewed authorization and the remaining QA/Developer safety checks. No Sec-Signoff.
## QA environment cleanup handoff (2026-11-05)

At that handoff checkpoint, PM reported QA was stopped at the consent preflight, with zero writes and no authenticated/413/upload probes. PM had assigned Developer to restore the single `:3000` service to the main DB and clean up disposable DB_ID 9 under the user's environment-cleanup direction. This was a handoff only; Security had not independently verified the restore or cleanup. The later QA subset run and possible fixture residue are recorded below. Status remains no Sec-Signoff.
## QA window update (2026-11-05 06:11 UTC)

QA/Tester reports no tests or requests are running on `:3000`; disposable DB_ID 9 remains available and protected DB_ID 8 was untouched. The suite remains stopped at the earlier read-only consent preflight failure. The user-selected consent hold remains in effect, so Security will not create or bypass consent and will not run authenticated probes. This window/DB status is teammate-reported and has not been independently rechecked; no Sec-Signoff.
## QA preflight correction and fixture isolation (2026-11-05)

I checked only allowlisted fields from the latest Developer/QA evidence. `tests/qa/evidence/qa-consent-rls-readonly-20261105.json` reports DB `memoha_qa_sprint05_974ffb8ee3` / DB_ID 9 and one RLS-visible `GRANTED` row for each existing base fixture (06:02 UTC). QA classifies the earlier zero-count preflight as an RLS false negative. `tests/qa/evidence/qa-db-recreated-identity-20261105.json` (06:14 UTC) maps all five app connections to DB_ID 9, preserves `memoha` as DB_ID 8, and reports a matching V025 checksum. I independently confirmed `GET /api/health` and the current build manifest on `:3000` both return 200; build ID is `rBL0XRbhMewk1JtvzBiw5`.

`tests/qa/evidence/qa-uploads-root-isolation-20261105.json` reports the live PID 28728 working directory as `.next/standalone`, resolving `uploadsRoot()` to the project `uploads` directory. Metadata-only checks report two pre-existing directories, while both QA fixture hash directories are absent; the harness guard and cleanup are limited to newly created fixture directories and leave pre-existing directories untouched. No directory contents were read or changed. This is a safe fixture-path constraint for later probes, not proof that the entire root has no other data.

At this 06:14 UTC checkpoint, QA/Tester reported no rerun or mutation. Its suite setup required consent records for 12 ephemeral synthetic users through the official onboarding endpoint. The full suite was still paused pending authorization for that distinct 12-user scope. Security had not run authenticated or upload probes; no Sec-Signoff. The later authorization and subsequent hold/teardown reports are recorded in the sections below; this checkpoint is historical, not the current environment status.
## QA suite authorization (2026-11-05)

The user approved the scoped QA suite setup after reviewing that it will write consent records for 12 ephemeral synthetic users through the official onboarding endpoint, rotate the disposable QA Admin fixture password, and create/clean test accounts and upload fixtures on DB_ID 9 only. No direct SQL consent or Gmail/email test is authorized. Security had not run authenticated probes and would not overlap QA. QA was asked to rerun its database/build/fixture preflight, preserve DB_ID 8 and the two pre-existing upload directories, and report cleanup before Security resumed. No Sec-Signoff.

## Latest PM correction and teardown handoff (2026-11-05)

PM reiterates that the zero-consent count was an RLS false negative and that the earlier suite attempt ended before writes. This agrees with the RLS-aware evidence above. PM also reported the user chose to keep tests paused and that Developer was restoring `:3000` and cleaning up the disposable QA environment. That operational status was teammate-reported and not independently verified at that checkpoint. A later QA run and Security's read-only `:3000` check are recorded below; the earlier preflight result is historical, not the latest QA outcome.

**Gate status: PARTIAL — no Sec-Signoff.** F-1/F-2/F-3 remain source/disposable-fixture evidence only; authenticated USER/Admin and upload-boundary checks, live route-level 413/no-write, and running Compose worker checks remain unverified. During the reported teardown, Security did only the bounded anonymous GET checks recorded below. Do not treat the current `:3000` DB mapping or DB_ID 9 cleanup as complete until Developer provides read-only restore/cleanup evidence. Gmail/email remains SKIPPED.

## QA subset run c7d304f0 and current read-only check (2026-11-05)

QA's process/evidence artifact records `npx playwright test --config tests/qa/playwright.sprint04.config.ts --grep-invert S04-RBAC` completed with exit 1: one failed, five not run. The failure was `S04-USR-01..08`, which timed out after 180 seconds at `getByText(fixtureUsers[0].email).toBeVisible()` after search. The saved screenshot shows the search query and a matching synthetic row/email. This is a mismatch between the failed assertion and the saved visual state; the artifacts do not determine whether selector matching, timing, or fixture value caused it, and the screenshot does not turn the assertion into a pass. The `afterAll` attempt to delete 12 synthetic users failed with `ECONNREFUSED` on `localhost:3000`. QA's inspection did not query DB_ID 9 or change DBs; it reports possible fixture residue. It relays that Developer had a read-only count of 14 `@example.test` users, which Security has not independently checked. Do not describe the fixtures as cleaned or claim zero suite writes based on the prior preflight-only attempt.

QA's process snapshot recorded no listener at its observation time. Later in this Security turn (approximately 08:03 UTC), `Get-NetTCPConnection -LocalPort 3000 -State Listen` showed a Node process (PID 29868) on `127.0.0.1:3000`; read-only `GET /api/health` and `GET /signup` each returned 200. The signup HTML did not yield a build ID through the checked manifest-path pattern. Follow-up anonymous GETs returned 401 for `/api/admin/users`, `/api/admin/feedbacks`, `/api/admin/accounts`, and a synthetic `/api/uploads/<uuid>.png`; response bodies were discarded. This confirms unauthenticated access was denied on the responding instance, but does not establish its build ID, current database, or authenticated role boundary. Security sent no authenticated, upload, multipart, DELETE, or other data-changing request and did not connect to either database. DB_ID 9 residue/cleanup and the current `:3000` database mapping remain unverified.

**Gate status remains PARTIAL — no Sec-Signoff.** Current blockers are authenticated USER/Admin and upload-boundary evidence, live multipart 413/no-write evidence, Compose worker runtime evidence, and a verified disposition of QA fixture residue. The QA run's connection refusal during cleanup and the later healthy response are time-separated observations; do not infer successful cleanup or a stable server/database mapping from either alone. Gmail/email remains SKIPPED.
