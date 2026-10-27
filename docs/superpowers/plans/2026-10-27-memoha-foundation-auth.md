# Memoha Foundation and Authentication Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Chạy Memoha trên local với SQL Server, migration có phiên bản, dữ liệu cô lập theo tài khoản và xác thực email/Google có cổng tuổi 16+.

**Architecture:** Next.js giữ UI và Route Handlers; Better Auth dùng pool `app_auth` riêng, còn CRM dùng `mssql` pool `app_runtime`. Module DB đặt `SESSION_CONTEXT` trên cùng transaction và dọn trước khi trả connection; `requireUser()` là Interface duy nhất để lấy actor ACTIVE cho route CRM.

**Tech Stack:** Node.js 24 LTS, Next.js 16 App Router, TypeScript strict, Tailwind CSS, Better Auth 1.7.x, SQL Server 2022 Developer local, Kysely MS SQL/Tedious cho auth, `mssql` cho CRM, T-SQL migrations, `node:test` hiện có, Playwright cho browser.

**Spec:** [SRS v3.6](../../MEMOHA-SRS-V3.6.md) FR-01/NFR-01/NFR-08; [TDD v1.1](../../MEMOHA-TDD-V1.1.md) §§2–5, 9, G-07/G-08.

## Global Constraints

- Đăng ký công khai từ **16 tuổi**; 13–15 nằm ngoài beta. Cách xác nhận và đồng ý với nhóm 16–17 phải qua G-01 trước beta.
- Mật khẩu **6–64 ký tự**, chấp nhận Unicode/khoảng trắng; không thêm kiểm tra độ mạnh, danh sách cấm hoặc mẫu ký tự.
- Reset token TTL **1800 giây**; xác minh email trước khi kích hoạt tài khoản email/password; reset thu hồi mọi phiên cũ.
- Better Auth tables là `user`, `account`, `session`, `verification`, `rateLimit`; `user.id` và FK `user_id` là `varchar(36)` UUID; tên/nội dung tiếng Việt là `nvarchar`.
- T-SQL migrations là nguồn schema duy nhất; không chạy Better Auth `migrate` trong production. Auth pool, CRM pool, migration login tách quyền.
- Không ghi token, password, email body, tên/ghi chú riêng hoặc consent evidence vào log. Local dùng dữ liệu giả và `.env.local` không commit.

## Review Focus

- Request trực tiếp `/api/auth/*` bỏ qua màn tuổi: thử tạo user dưới 16 hoặc thiếu attestation phải bị chặn (Task 4).
- Phiên `PENDING_EMAIL`/`PENDING_CONSENT` vẫn có cookie: mọi route CRM trả 403 (Task 3–4).
- Pool tái sử dụng sau request A: request B không đọc được hàng của A kể cả khi A lỗi giữa transaction (Task 2).
- Reset với token đã dùng/hết hạn và email không tồn tại: không tiết lộ tài khoản, không tái sử dụng token, phiên cũ bị thu hồi (Task 3).
- Google trùng email chưa link: không tự gộp tài khoản hay cấp quyền vào dữ liệu cũ (Task 4).

---

## File map

- `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/globals.css`: app buildable; `package.json` có `dev`, `build`, `typecheck`, `test`, `test:db`, `test:e2e`, `db:migrate`.
- `compose.local.yml`, `.env.local.example`, `.gitignore`: SQL Server Developer + Mailpit local; SQL chỉ bind `127.0.0.1:14333`; bí mật thật chỉ trong `.env.local`.
- `docs/MEMOHA-SRS-V3.7.md`, `docs/MEMOHA-TDD-V1.2.md`: sao chép baseline và ghi các quyết định trong roadmap trước khi code; bản cũ giữ nguyên.
- `migrations/V001__auth_and_migration_metadata.sql`, `scripts/migrate.ts`, `tests/db/migrations.test.ts`: schema auth đã rà soát, version/checksum/application lock.
- `migrations/V002__identity_and_rls.sql`, `scripts/provision-local-db.ts`, `src/server/db/tenant.ts`, `src/server/db/pools.ts`, `tests/db/tenant.test.ts`: consent/settings, DB identities, RLS và transaction context.
- `src/server/auth/auth.ts`, `src/server/auth/require-user.ts`, `src/server/auth/email.ts`, `src/app/api/auth/[...all]/route.ts`, `tests/auth/email-password.test.ts`: Better Auth và Interface actor.
- `src/app/(auth)/login/page.tsx`, `src/app/(auth)/signup/page.tsx`, `src/app/(auth)/forgot-password/page.tsx`, `src/app/(auth)/reset-password/page.tsx`: màn auth.
- `playwright.config.ts`: chỉ thêm khi Task 3 tạo E2E browser; dùng server local và dữ liệu giả.
- `src/server/auth/age-attestation.ts`, `src/app/api/onboarding/age/route.ts`, `src/app/api/onboarding/consent/route.ts`, `src/app/(auth)/onboarding/page.tsx`, `tests/auth/onboarding.test.ts`, `tests/e2e/auth.spec.ts`: cổng tuổi/consent và Google.

### Task 1: Local app, migration runner và auth schema

**Files:** Tạo `docs/MEMOHA-SRS-V3.7.md`, `docs/MEMOHA-TDD-V1.2.md`, `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/globals.css`, `compose.local.yml`, `.env.local.example`, `.gitignore`, `migrations/V001__auth_and_migration_metadata.sql`, `scripts/migrate.ts`, `tests/db/migrations.test.ts`.

**Interfaces:** Produces `migrate(databaseUrl: string): Promise<void>` từ `scripts/migrate.ts`; `npm run db:migrate`; test DB dùng SQL tại `127.0.0.1:14333` qua env, không hardcode password.

- [ ] **Step 1: Cập nhật spec**: repo Git đã được controller tạo để lập worktree; tạo SRS v3.7/TDD v1.2 từ baseline, ghi bốn quyết định trong [roadmap](README.md), sửa ERD/schema/luồng reminder, timezone và tag. Review diff tài liệu trước migration.
- [ ] **Step 2: Bootstrap test harness**: tạo app/package lock/Compose tối thiểu, cấu hình `npm run test:db`, typecheck/build và `.env.local.example`; chạy `docker compose -f compose.local.yml up -d db mailpit` để test đỏ có DB kết nối được.
- [ ] **Step 3: Viết test đỏ** `migrations.test.ts`: migration lần đầu tạo đúng 5 bảng Better Auth cùng `account_status`/`app_role`; chạy lần hai không đổi schema; checksum thay đổi cùng version bị từ chối; hai runner đồng thời chỉ một runner áp dụng mỗi migration.
- [ ] **Step 4: Chạy** `npm run test:db -- tests/db/migrations.test.ts`; **expected:** FAIL vì runner/schema chưa có.
- [ ] **Step 5: Implement runner + V001**; dùng `sp_getapplock`, bảng `schema_migrations(version,checksum,applied_at,applied_by)`, transaction cho mỗi migration; auth DDL lấy từ output Better Auth 1.7.x đã review, đổi `user.name` sang `nvarchar(255)`, thêm `account_status`/`app_role` không nhận input từ client.
- [ ] **Step 6: Chạy** `docker compose -f compose.local.yml up -d db mailpit`, `npm run db:migrate`, `npm run test:db -- tests/db/migrations.test.ts`, `npm run typecheck`, `npm run build`; **expected:** tất cả PASS, DB local chạy, app mở được trang chủ trống.
- [ ] **Step 7: Commit** app/config, spec mới, lockfile, V001, runner và test với message `feat: bootstrap local app and versioned auth schema`.

### Task 2: DB identity và cô lập dữ liệu

**Files:** Tạo `migrations/V002__identity_and_rls.sql`, `scripts/provision-local-db.ts`, `src/server/db/pools.ts`, `src/server/db/tenant.ts`, `tests/db/tenant.test.ts`; cập nhật `.env.local.example` và `package.json` script `db:provision:local`.

**Interfaces:** Produces `withUserContext<T>(userId: string, work: (tx: import('mssql').Transaction) => Promise<T>): Promise<T>`; mọi repository CRM của các plan sau chỉ nhận `tx` từ hàm này và luôn thêm predicate owner.

- [ ] **Step 1: Viết test đỏ**: thiếu/sai `SESSION_CONTEXT` đọc 0 hàng; A chỉ đọc/sửa hàng A; B không đọc/sửa hàng A; A ném lỗi rồi B dùng lại pool vẫn chỉ thấy B; `app_auth` không có DML trên CRM; `app_runtime` không có DML trên 5 bảng auth.
- [ ] **Step 2: Chạy** `npm run test:db -- tests/db/tenant.test.ts`; **expected:** FAIL.
- [ ] **Step 3: Implement V002, local login provisioning và `withUserContext`**: consent/settings là bảng tenant để test RLS với hai auth user giả; inline RLS filter + block predicate fail-closed. T-SQL migration định nghĩa roles/grants; script provisioning local dùng SA từ env để tạo login/user riêng, không hardcode password, idempotent và không dùng trong production. Đặt và xóa `SESSION_CONTEXT(N'user_id')` **khi transaction vẫn giữ connection, trước commit/rollback**; đường lỗi không dọn được phải loại bỏ connection khỏi tái sử dụng (nếu driver không hỗ trợ an toàn, dùng connection CRM riêng không tái sử dụng cho đến khi có giải pháp được test). Không dùng pool auth cho CRM.
- [ ] **Step 4: Chạy** `npm run db:migrate`, `npm run db:provision:local`, `npm run test:db -- tests/db/tenant.test.ts`; **expected:** PASS cả reuse/error path và SQL permission denied cho quyền bị cấm; lưu evidence phiên bản SQL Server local và kiểm tra G-07 riêng trước beta.
- [ ] **Step 5: Commit** với message `feat: isolate tenant database access`.

### Task 3: Email/password, verify, reset và Interface actor

**Files:** Tạo `src/server/auth/auth.ts`, `src/server/auth/require-user.ts`, `src/server/auth/email.ts`, `src/app/api/auth/[...all]/route.ts`, `src/app/(auth)/login/page.tsx`, `src/app/(auth)/signup/page.tsx`, `src/app/(auth)/forgot-password/page.tsx`, `src/app/(auth)/reset-password/page.tsx`, `tests/auth/email-password.test.ts`, `tests/e2e/auth.spec.ts`, `playwright.config.ts`; cập nhật `package.json`, `package-lock.json`, `.env.local.example`.

**Interfaces:** Produces `requireUser(headers: Headers): Promise<{ userId: string; role: 'USER' }>` và `requireCatalogAdmin(headers: Headers): Promise<{ userId: string; role: 'CATALOG_ADMIN' }>`; lỗi chưa đăng nhập là 401, chưa ACTIVE hoặc sai role là 403. Produces `sendAuthEmail(to: string, subject: string, html: string): Promise<void>` dùng SMTP local; email body không log.

- [ ] **Step 1: Viết test đỏ**: 5 ký tự bị từ chối, 6 ký tự/Unicode được nhận; chưa verify không có quyền CRM; admin không qua `requireUser` và USER không qua `requireCatalogAdmin`; verify token một lần; forgot trả cùng thông điệp cho email có/không có tài khoản; reset token sau 30 phút hoặc dùng lại bị từ chối; reset vô hiệu hóa phiên cũ và gửi email báo đổi mật khẩu; rate limit nguồn + HMAC account bucket chặn vượt ngưỡng mà không lộ email; link email dùng domain cấu hình, không lấy Host header.
- [ ] **Step 2: Chạy** `npm test -- tests/auth/email-password.test.ts`; **expected:** FAIL.
- [ ] **Step 3: Cấu hình Better Auth 1.7.x** theo TDD (Argon2id qua `argon2`, hashed verification identifier, session DB không cache, rate limit DB + HMAC account bucket), route `/api/auth/*`, `requireUser`, email callback qua SMTP Mailpit bằng `nodemailer` và UI auth; thêm Playwright test script/config. Không tự tạo endpoint thay chức năng Better Auth.
- [ ] **Step 4: Chạy** unit/integration test trên, `npm run test:e2e -- tests/e2e/auth.spec.ts`, `npm run typecheck`, `npm run build`; **expected:** PASS; Mailpit nhận link local nhưng log ứng dụng không chứa token.
- [ ] **Step 5: Commit** với message `feat: add password authentication and recovery`.

### Task 4: Cổng tuổi, consent và Google OAuth

**Files:** Tạo `age-attestation.ts`, onboarding routes/page, `tests/auth/onboarding.test.ts`; cập nhật `src/server/auth/auth.ts`, `require-user.ts`, `tests/e2e/auth.spec.ts`.

**Interfaces:** Produces `issueAgeAttestation(isAtLeast16: boolean): string | null` và `verifyAgeAttestation(value: string): boolean`; attestation có chữ ký HMAC, nonce, TTL 10 phút. Consent route nhận `{ purpose, policyVersion, accepted }` từ session user hiện hành, ghi `ConsentRecords`, chuyển ACTIVE chỉ khi các điều kiện bắt buộc hoàn tất.

- [ ] **Step 1: Viết test đỏ**: dưới 16/thiếu/giả chữ ký/hết hạn đều không tạo user qua Better Auth email hoặc Google; PENDING_CONSENT không gọi CRM; đồng ý tùy chọn tắt mặc định; Google email chưa verify không kích hoạt; email trùng không tự link; link chủ động cần phiên và re-auth gần đây; Google-only không được cấp token đặt lại mật khẩu.
- [ ] **Step 2: Chạy** `npm test -- tests/auth/onboarding.test.ts`; **expected:** FAIL.
- [ ] **Step 3: Implement** bước xác nhận tuổi trước signup, Better Auth `user.validateUserInfo` kiểm attestation ở server cho `create-user`, consent version/status tối thiểu và Google OAuth theo TDD; thử Google thật khi có client credentials. Nếu thiếu credentials local, giữ test mock và ghi gate G-08 chưa đạt.
- [ ] **Step 4: Chạy** unit test, `npm run test:e2e -- tests/e2e/auth.spec.ts`, `npm run typecheck`, `npm run build`; **expected:** PASS các luồng local/mock; G-01/G-08 chỉ PASS sau kiểm thử và duyệt riêng trước beta.
- [ ] **Step 5: Commit** với message `feat: gate onboarding by age and consent`.

## Self-review / handoff

FR-01 và NFR-01/08 có task/test; phần chính sách tuổi 16–17 và Google OAuth thật còn ở G-01/G-08. Sau plan này, route CRM của các plan sau chỉ dùng `requireUser()` và `withUserContext()`; không sao chép kiểm tra quyền qua từng repository. Xem [roadmap](README.md) để tiếp tục.
